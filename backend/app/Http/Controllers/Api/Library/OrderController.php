<?php

namespace App\Http\Controllers\Api\Library;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\Library\CreateClientOrderRequest;
use App\Http\Requests\Library\CreateOrderClientRequest;
use App\Http\Requests\Library\OrderPayRequest;
use App\Http\Requests\Library\OrderStatusRequest;
use App\Mail\WelcomeEmail;
use App\Models\Address;
use App\Models\Client;
use App\Models\Level;
use App\Models\Order;
use App\Models\Product;
use App\Models\Receipt;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\Teacher;
use App\Models\Transaction;
use App\Models\User;
use App\Services\TenantContext;
use App\Services\TransactionLedgerService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class OrderController extends Controller
{
    use ValidatesSorting;

    public function __construct(
        protected TransactionLedgerService $ledger
    ) {
    }

    public function index(Request $request)
    {
        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['id', 'status', 'total', 'client_id', 'user_id', 'receipt_id', 'created_at', 'updated_at']
        );

        $orders = Order::with(['products.pictures', 'products.authorTeacher.user', 'client.user.phone_numbers'])
            ->orderBy($sortBy, $sortDirection)
            ->get();

        return response()->json($orders, 200);
    }

    public function create_order_client(CreateOrderClientRequest $request, $id)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated, $id) {
            $user = User::find($id);

            $order = Order::create([
                'status' => 'pending',
            ]);

            if ($user) {
                $client = $user->client ?: $user->client()->create([]);
                $client->orders()->save($order);
            }
            $total = 0;

            foreach ($validated['products'] as $product) {
                $product_data = Product::find($product['id']);

                if (!$product_data) {
                    return response()->json(['message' => 'Product not found'], 404);
                }

                $qte = $product['qte'];
                $price = $product_data->price;

                $order->products()->attach($product_data->id, [
                    'qte' => $qte,
                    'price' => $price,
                ]);

                $total += $qte * $price;
            }

            $order->total = $total;
            $order->save();

            return response()->json([
                'message' => 'Order created successfully',
                'id' => $order->id,
                'order' => $order->load(['products', 'client.user']),
            ], 201);
        });
    }

    public function show_order_products($id)
    {
        $order = Order::with(['products.pictures', 'products.authorTeacher.user', 'client.user.phone_numbers', 'receipt'])->findOrFail($id);

        if (!$order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        return response()->json($order, 200);
    }

    public function createGuest(Request $request)
    {
        $input = $request->all();

        $rawRole = $input['role'] ?? null;
        if (is_string($rawRole) && trim($rawRole) !== '') {
            $input['role'] = strtolower(trim($rawRole));
        } else {
            $input['role'] = 'client';
        }

        if (array_key_exists('phone_numbers', $input) || array_key_exists('phone_number', $input)) {
            $phones = $input['phone_numbers'] ?? $input['phone_number'] ?? [];
            if (is_string($phones)) {
                $trimmed = trim($phones);
                $input['phone_numbers'] = $trimmed === '' ? [] : [$trimmed];
            } elseif (is_array($phones)) {
                $input['phone_numbers'] = array_values(array_filter(
                    array_map(fn ($p) => is_scalar($p) ? trim((string) $p) : '', $phones),
                    fn ($p) => $p !== ''
                ));
            }
        }

        $validated = Validator::make($input, [
            'firstname' => ['required', 'string', 'max:255'],
            'lastname' => ['required', 'string', 'max:255'],
            'address' => ['required', 'string', 'max:255'],
            'birthdate' => ['required', 'string', 'max:255'],
            'birthplace' => ['required', 'string', 'max:255'],
            'role' => ['required', 'string', Rule::in(['client', 'student', 'supervisor', 'parent'])],
            'phone_numbers' => ['required', 'array', 'min:1'],
            'phone_numbers.*' => ['required', 'string', 'max:20'],
            'gender' => ['required', 'in:male,female'],
            'email' => ['required', 'string', 'email', 'max:255'],
            'level_id' => ['required_if:role,student', 'nullable', 'exists:levels,id'],
            'city' => ['nullable', 'string', 'max:255'],
            'wilaya' => ['nullable', 'string', 'max:255'],
            'street' => ['nullable', 'string', 'max:255'],
            'products' => ['nullable', 'array'],
            'products.*.id' => ['required', 'uuid'],
            'products.*.qte' => ['required', 'integer', 'min:1'],
        ])->validate();

        $requestedProducts = $validated['products'] ?? [];
        $authUser = auth('api')->user() ?? $request->user();
        $activeSchoolId = app(TenantContext::class)->schoolId() ?? $authUser?->school_id;
        $activeDepartmentId = app(TenantContext::class)->departmentId();

        $resolvedProducts = [];
        foreach ($requestedProducts as $item) {
            $productQuery = $activeSchoolId
                ? Product::query()
                : Product::withoutGlobalScope('tenant');
            $productModel = $productQuery->find($item['id']);
            if (! $productModel) {
                return response()->json(['message' => 'Product not found'], 404);
            }
            $pid = (string) $productModel->id;
            if (isset($resolvedProducts[$pid])) {
                $resolvedProducts[$pid]['qte'] += (int) $item['qte'];
            } else {
                $resolvedProducts[$pid] = [
                    'model' => $productModel,
                    'qte' => (int) $item['qte'],
                ];
            }
        }
        $resolvedProducts = array_values($resolvedProducts);

        return DB::transaction(function () use ($validated, $resolvedProducts, $activeSchoolId, $activeDepartmentId) {
            $orderSchoolId = $activeSchoolId ?: ($resolvedProducts[0]['model']->school_id ?? null);
            $orderDepartmentId = $activeDepartmentId ?: ($resolvedProducts[0]['model']->department_id ?? null);

            $normalizedEmail = strtolower(trim((string) $validated['email']));
            $user = User::whereRaw('LOWER(email) = ?', [$normalizedEmail])->first();

            if ($user) {
                if ($orderSchoolId) {
                    $user->schools()->syncWithoutDetaching([
                        $orderSchoolId => [
                            'department_id' => $orderDepartmentId,
                            'role' => $validated['role'] ?? $user->role ?? 'client',
                            'is_default' => false,
                        ],
                    ]);
                }
                if ($user->phone_numbers()->count() === 0 && ! empty($validated['phone_numbers'])) {
                    $user->phone_numbers()->createMany(
                        collect($validated['phone_numbers'])
                            ->map(fn ($phone) => ['value' => $phone])
                            ->toArray()
                    );
                }
            } else {
                $password = Str::upper(Str::random(6));
                $user = User::create([
                    'email' => $validated['email'],
                    'firstname' => $validated['firstname'],
                    'lastname' => $validated['lastname'],
                    'address' => $validated['address'],
                    'birthplace' => $validated['birthplace'],
                    'birthdate' => $validated['birthdate'],
                    'role' => $validated['role'],
                    'gender' => $validated['gender'],
                    'school_id' => $orderSchoolId,
                    'department_id' => $orderDepartmentId,
                    'password' => Hash::make($password),
                ]);

                if ($orderSchoolId) {
                    $user->schools()->syncWithoutDetaching([
                        $orderSchoolId => [
                            'department_id' => $orderDepartmentId,
                            'role' => $user->role,
                            'is_default' => true,
                        ],
                    ]);
                }

                $user->phone_numbers()->createMany(
                    collect($validated['phone_numbers'] ?? [])
                        ->map(fn ($phone) => ['value' => $phone])
                        ->toArray()
                );

                if (! empty($validated['wilaya']) && ! empty($validated['city']) && ! empty($validated['street'])) {
                    $user->address()->save(new Address([
                        'city' => $validated['city'],
                        'wilaya' => $validated['wilaya'],
                        'street' => $validated['street'],
                    ]));
                }

                $content = Storage::exists('default-profile-picture.jpeg')
                    ? Storage::get('default-profile-picture.jpeg')
                    : null;
                if ($content !== null) {
                    $fileName = substr(bin2hex(random_bytes(32)), 0, 64);
                    $fileUrl = '/avatars/' . $fileName . '.jpeg';
                    Storage::put($fileUrl, $content);
                    $user->profile_picture()->updateOrCreate([], ['url' => $fileUrl]);
                }

                try {
                    $mailData = [
                        'url' => env('APP_URL') . '/api/email/verify?id=' . $user->id . '&code=' . $user->password,
                        'firstname' => $validated['firstname'],
                        'lastname' => $validated['lastname'],
                        'birthplace' => $validated['birthplace'],
                        'birthdate' => $validated['birthdate'],
                        'email' => $user->email,
                        'code' => $password,
                        'gender' => $validated['gender'],
                    ];
                    Mail::to($user)->queue(new WelcomeEmail($mailData));
                } catch (\Throwable $th) {
                }
            }

            $client = $user->client ?: $user->client()->create([]);

            $order = null;
            if (! empty($resolvedProducts)) {
                $order = Order::create([
                    'status' => 'pending',
                    'school_id' => $orderSchoolId,
                ]);
                $client->orders()->save($order);

                $total = 0;
                foreach ($resolvedProducts as $entry) {
                    $productModel = $entry['model'];
                    $qte = $entry['qte'];
                    $price = $productModel->price;

                    $order->products()->attach($productModel->id, [
                        'qte' => $qte,
                        'price' => $price,
                    ]);

                    $total += $qte * $price;
                }

                $order->total = $total;
                $order->save();
            }

            $payload = $user->fresh(['client', 'phone_numbers'])->toArray();
            if ($order) {
                $payload['order'] = $order->load(['products', 'client.user.phone_numbers']);
            }

            return response()->json($payload, 201);
        });
    }

    public function order_status(OrderStatusRequest $request, $id)
    {
        $validated = $request->validated();
        $action = $validated['action'];

        return DB::transaction(function () use ($action, $id, $request) {
            $order = Order::with(['products', 'client'])->findOrFail($id);
            $wasPaid = in_array($order->status, ['paid', 'completed'], true);

            $order->status = $action;
            $order->save();

            if (! $wasPaid && in_array($action, ['paid', 'completed'], true)) {
                $this->snapshotOrderProductAuthorCuts($order);
                $actor = auth('api')->user() ?? $request->user();
                $this->recordLibraryOrderTransaction($order, (float) ($order->total ?? 0), $actor);
            }

            return response()->json(['message' => 'Status updated successfully'], 200);
        });
    }

    public function order_pay(OrderPayRequest $request, $id)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated, $id, $request) {
            $order = Order::with(['client', 'products'])->find($id);

            if (!$order) {
                return response()->json(['message' => 'Order not found'], 404);
            } else if ($order->status != "pending") {
                return response()->json(['message' => 'check order status'], 400);
            }

            $actor = auth('api')->user() ?? $request->user();
            $schoolId = $order->school_id ?: app(TenantContext::class)->schoolId() ?: $actor?->school_id;
            $admin = User::where("role", "=", "admin")
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->first()
                ?? User::where("role", "=", "admin")->first();
            $amount = (float) ($validated['total'] ?? $order->total ?? 0);

            if ($admin) {
                $wallet = $this->ledger->schoolWalletForUser($admin, $schoolId);
                $wallet->balance += $amount;
                $wallet->save();
            }

            $this->snapshotOrderProductAuthorCuts($order);

            $order->status = "paid";

            $receipt = Receipt::create([
                'total' => $validated['total'] ?? $order->total,
                'type' => 'order',
                'user_id' => $order->client?->user_id,
                'employee_id' => $actor?->id,
            ]);

            $order->receipt()->associate($receipt);
            $order->save();

            $this->recordLibraryOrderTransaction($order, $amount, $actor);

            $order->load(['products.pictures', 'products.authorTeacher.user', 'client.user.phone_numbers']);
            return response()->json(['receipt' => $receipt, 'order' => $order], 200);
        });
    }

    public function delete_order($id)
    {
        $order = Order::findOrFail($id);
        if ($order->status !== "paid") {
            $order->products()->detach();
            $order->delete();
        }
        return response()->json(200);
    }

    public function create_client(CreateClientOrderRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($request, $validated) {
            $authUser = auth('api')->user() ?? $request->user();
            $activeSchoolId = app(TenantContext::class)->schoolId() ?? $authUser?->school_id;
            $activeDepartmentId = app(TenantContext::class)->departmentId();
            $normalizedEmail = strtolower(trim((string) $validated['email']));
            $user = User::whereRaw('LOWER(email) = ?', [$normalizedEmail])->first();

            if ($user) {
                if ($activeSchoolId) {
                    $user->schools()->syncWithoutDetaching([
                        $activeSchoolId => [
                            'department_id' => $activeDepartmentId,
                            'role' => $validated['role'] ?? $user->role ?? 'client',
                            'is_default' => false,
                        ],
                    ]);
                }
                if (! $user->client) {
                    $user->client()->save(new Client());
                }
                return response()->json($user, 201);
            }

            $client = new Client();
            $password = Str::upper(Str::random(6));
            $user = User::create([
                'email' => $validated['email'],
                'firstname' => $validated['firstname'],
                'lastname' => $validated['lastname'],
                'birthplace' => $validated['birthplace'],
                'birthdate' => $validated['birthdate'],
                'role' => $validated['role'] ?? 'client',
                'gender' => $validated['gender'] ?? 'male',
                'school_id' => $activeSchoolId,
                'department_id' => $activeDepartmentId,
                'password' => Hash::make($password),
            ]);
            if ($activeSchoolId) {
                $user->schools()->syncWithoutDetaching([
                    $activeSchoolId => [
                        'department_id' => $activeDepartmentId,
                        'role' => $user->role,
                        'is_default' => true,
                    ],
                ]);
            }
            $user->client()->save($client);

            $user->phone_numbers()->delete();
            $user->phone_numbers()->createMany(
                collect($validated['phone_numbers'] ?? [])
                    ->map(fn($phone) => ['value' => $phone])
                    ->toArray()
            );

            if (!empty($validated['wilaya']) && !empty($validated['city']) && !empty($validated['street'])) {
                $address = new Address([
                    'city' => $validated['city'],
                    'wilaya' => $validated['wilaya'],
                    'street' => $validated['street'],
                ]);
                $user->address()->save($address);
            }
            if ($user->role == 'teacher') {
                $user->teacher()->save(new Teacher([
                    'modules' => implode("|", $validated['modules'] ?? []),
                    'levels' => implode("|", $validated['levels'] ?? []),
                    'percentage' => $validated['percentage'] ?? 0,
                ]));
            } elseif ($user->role == 'student') {
                $level = isset($validated['level_id']) ? Level::find($validated['level_id']) : null;
                $student = new Student();
                $user->student()->save($student);
                if ($level) {
                    $level->students()->save($student);
                }
                return Student::with(['user', 'level'])->find($student->id);
            } elseif ($user->role == 'supervisor') {
                $user->supervisor()->save(new Supervisor());
            }
            $client->save();

            $content = Storage::get('default-profile-picture.jpeg');
            if ($content !== null) {
                $bytes = random_bytes(ceil(64 / 2));
                $hex = bin2hex($bytes);
                $file_name = substr($hex, 0, 64);
                $file_url = '/avatars/' . $file_name . '.jpeg';
                Storage::put($file_url, $content);
                $user->profile_picture()->updateOrCreate(['url' => $file_url]);
            }

            try {
                $mailData = [
                    'url' => env('APP_URL') . '/api/email/verify?id=' . $user->id . '&code=' . $user->password,
                    'firstname' => $validated['firstname'],
                    'lastname' => $validated['lastname'],
                    'birthplace' => $validated['birthplace'],
                    'birthdate' => $validated['birthdate'],
                    'email' => $user->email,
                    'code' => $password,
                    'gender' => $validated['gender'] ?? 'male',
                ];
                $user->save();
                Mail::to($user)->queue(new WelcomeEmail($mailData));
            } catch (\Throwable $th) {
            }

            $order = Order::create([
                'status' => 'pending',
            ]);

            if ($user['role'] == 'client') {
                $user->client->orders()->save($order);
            }
            $total = 0;

            foreach ($validated['products'] ?? [] as $product) {
                $product_data = Product::find($product['id']);

                if (!$product_data) {
                    return response()->json(['message' => 'Product not found'], 404);
                }

                $qte = $product['qte'];
                $price = $product_data->price;

                $order->products()->attach($product_data->id, [
                    'qte' => $qte,
                    'price' => $price,
                ]);

                $total += $qte * $price;
            }

            $order->total = $total;
            $order->save();

            return response()->json(200);
        });
    }

    public function order_receipt($id)
    {
        $order = Order::with(['products.pictures', 'products.authorTeacher.user', 'client.user.phone_numbers'])->findOrFail($id);
        return response()->json(['receipt' => $order->receipt, 'order' => $order], 200);
    }

    /**
     * Snapshot each product's author royalty configuration onto the order_product pivot row when paid.
     */
    protected function snapshotOrderProductAuthorCuts(Order $order): void
    {
        $order->loadMissing('products');

        foreach ($order->products as $product) {
            $ownership = $product->ownership_type ?: 'school';
            $qte = max(1, (int) ($product->pivot->qte ?? 1));
            $unitPrice = (float) ($product->pivot->price ?? $product->price ?? 0);

            if ($ownership === 'school') {
                $order->products()->updateExistingPivot($product->id, [
                    'author_cut_type' => null,
                    'author_cut_value' => null,
                    'author_cut_amount' => 0,
                ]);
                continue;
            }

            $cutType = $product->author_cut_type ?: 'percentage';
            $cutValue = (float) ($product->author_cut_value ?? 0);
            $cutAmount = $cutType === 'fixed'
                ? round($cutValue * $qte, 2)
                : round($unitPrice * $qte * $cutValue / 100, 2);

            $order->products()->updateExistingPivot($product->id, [
                'author_cut_type' => $cutType,
                'author_cut_value' => $cutValue,
                'author_cut_amount' => $cutAmount,
            ]);
        }
    }

    /**
     * Record a single incoming library_order ledger row if not already recorded for this order.
     */
    protected function recordLibraryOrderTransaction(Order $order, float $amount, ?User $actor = null, string $paymentMethod = 'cash'): void
    {
        $alreadyRecorded = Transaction::query()
            ->where('reference_type', 'order')
            ->where('reference_id', $order->id)
            ->where('type', 'library_order')
            ->exists();

        if ($alreadyRecorded || $amount <= 0) {
            return;
        }

        $schoolId = $order->school_id ?: app(TenantContext::class)->schoolId() ?: $actor?->school_id;
        $userId = $order->client?->user_id ?? $actor?->id;

        $this->ledger->record([
            'school_id' => $schoolId,
            'department_id' => app(TenantContext::class)->departmentId(),
            'user_id' => $userId,
            'actor_id' => $actor?->id,
            'direction' => 'in',
            'type' => 'library_order',
            'payment_method' => $paymentMethod,
            'amount' => $amount,
            'reference_type' => 'order',
            'reference_id' => $order->id,
            'notes' => 'Library order #' . $order->id,
        ]);
    }
}
