<?php

namespace App\Http\Controllers\Api\Dawarat;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dawarat\CancelTicketRequest;
use App\Http\Requests\Dawarat\GuestTicketRequest;
use App\Http\Requests\Dawarat\PayTicketRequest;
use App\Http\Requests\Dawarat\StoreTicketRequest;
use App\Http\Requests\Dawarat\UpdateTicketRequest;
use App\Mail\WelcomeEmail;
use App\Models\Group;
use App\Models\Level;
use App\Models\Receipt;
use App\Models\ReceiptService;
use App\Models\Student;
use App\Models\Ticket;
use App\Models\Transaction;
use App\Models\User;
use App\Services\TenantContext;
use App\Services\TransactionLedgerService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class TicketController extends Controller
{
    use ValidatesSorting;

    public function __construct(
        protected TransactionLedgerService $ledger
    ) {
    }

    private const ALLOWED_SORT_COLUMNS = [
        'id',
        'row',
        'seat',
        'title',
        'price',
        'status',
        'location',
        'discount',
        'date',
        'student_id',
        'dawarat_id',
        'created_at',
        'updated_at',
    ];

    public function createGuest(GuestTicketRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated) {
            $password = Str::upper(Str::random(6));
            $user = User::create([
                'email' => $validated['email'],
                'firstname' => $validated['firstname'],
                'lastname' => $validated['lastname'],
                'birthplace' => $validated['birthplace'] ?? '',
                'birthdate' => $validated['birthdate'] ?? '',
                'role' => 'student',
                'gender' => $validated['gender'],
                'password' => Hash::make($password),
            ]);
            $user->phone_numbers()->delete();
            $user->phone_numbers()->createMany(
                collect($validated['phone_numbers'] ?? [])
                    ->map(fn($phone) => ['value' => $phone])
                    ->toArray()
            );
            $level = Level::findOrFail($validated['level_id']);
            $student = new Student();
            $user->student()->save($student);
            $level->students()->save($student);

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
                    'birthplace' => $validated['birthplace'] ?? '',
                    'birthdate' => $validated['birthdate'] ?? '',
                    'email' => $user->email,
                    'code' => $password,
                    'gender' => $validated['gender'],
                ];
                $user->save();
                Mail::to($user)->queue(new WelcomeEmail($mailData));
            } catch (\Throwable $th) {
            }

            $dawarat = Group::findOrFail($validated['dawarat_id']);
            $teacherName = trim(($dawarat->teacher?->user?->lastname ?? '') . ' ' . ($dawarat->teacher?->user?->firstname ?? ''));
            $levelLabel = trim(($dawarat->level?->year ?? '') . ' ' . ($dawarat->level?->education ?? '') . ' ' . ($dawarat->level?->specialty ?? ''));
            $ticket = Ticket::create([
                'school_id' => $dawarat->school_id,
                'row' => null,
                'seat' => null,
                'location' => $dawarat->amphi->location ?? null,
                'discount' => 0,
                'title' => 'dawarat: ' . $teacherName . '\nsubject: ' . $dawarat->module . '\nlevel: ' . $levelLabel,
                'date' => $dawarat->sessions()->orderBy('starts_at', 'desc')->first() ? $dawarat->sessions()->orderBy('starts_at', 'desc')->first()->starts_at : null,
                'price' => $dawarat->price_per_month,
            ]);
            $student->tickets()->save($ticket);
            $dawarat->tickets()->save($ticket);

            $amount = -($ticket->price - $ticket->discount);
            $user = $student->user;
            if ($user) {
                $wallet = $user->wallet()->firstOrCreate([], ['balance' => 0]);
                $wallet->balance += $amount;
                $wallet->save();

                $user->transactions()->save(new Transaction([
                    "amount" => $amount,
                ]));
            }

            return response()->json(['data' => $ticket], 201);
        });
    }

    public function create(StoreTicketRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated) {
            $student = Student::findOrFail($validated['student_id']);
            $dawarat = Group::findOrFail($validated['dawarat_id']);
            $teacherName = trim(($dawarat->teacher?->user?->lastname ?? '') . ' ' . ($dawarat->teacher?->user?->firstname ?? ''));
            $levelLabel = trim(($dawarat->level?->year ?? '') . ' ' . ($dawarat->level?->education ?? '') . ' ' . ($dawarat->level?->specialty ?? ''));
            $ticket = Ticket::create([
                'school_id' => $dawarat->school_id,
                'row' => $validated['row'] ?? null,
                'seat' => $validated['seat'] ?? null,
                'location' => $validated['location'] ?? null,
                'discount' => $validated['discount'] ?? 0,
                'title' => 'dawarat: ' . $teacherName . '\nsubject: ' . $dawarat->module . '\nlevel: ' . $levelLabel,
                'date' => $dawarat->sessions()->orderBy('starts_at', 'desc')->first() ? $dawarat->sessions()->orderBy('starts_at', 'desc')->first()->starts_at : null,
                'price' => $dawarat->price_per_month,
            ]);
            $student->tickets()->save($ticket);
            $dawarat->tickets()->save($ticket);

            $amount = -($ticket->price - $ticket->discount);
            $user = $student->user;
            if ($user) {
                $wallet = $user->wallet()->firstOrCreate([], ['balance' => 0]);
                $wallet->balance += $amount;
                $wallet->save();

                $user->transactions()->save(new Transaction([
                    "amount" => $amount,
                ]));
            }

            return response()->json(['data' => $ticket], 201);
        });
    }

    public function index(Request $request)
    {
        $request->validate([
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'perPage' => ['nullable', 'integer', 'min:1'],
            'search' => ['nullable', 'string'],
        ]);

        [$sortBy, $sortDirection] = $this->validatedSorting($request, self::ALLOWED_SORT_COLUMNS);
        $perPage = $request->query('perPage', 10);
        $search = $request->query('search', '');

        $ticketsQuery = Ticket::with(['dawarat.teacher.user', 'dawarat.level', 'student.user', 'dawarat.amphi.sections'])->when($search, function ($query) use ($search) {
            return $query->where(function ($subQuery) use ($search) {
                $subQuery->where('title', 'like', "%$search%")
                    ->orWhere('status', 'like', "%$search%");
            });
        });

        $tickets = $ticketsQuery->orderBy($sortBy, $sortDirection)
            ->paginate($perPage);

        return $tickets;
    }

    public function getWaiting(Request $request)
    {
        $request->validate([
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'perPage' => ['nullable', 'integer', 'min:1'],
            'search' => ['nullable', 'string'],
        ]);

        [$sortBy, $sortDirection] = $this->validatedSorting($request, self::ALLOWED_SORT_COLUMNS);
        $perPage = $request->query('perPage', 10);
        $search = $request->query('search', '');

        $ticketsQuery = Ticket::with(['dawarat.teacher.user', 'dawarat.level', 'student.user', 'dawarat.amphi.sections'])
            ->where('status', 'waiting')
            ->when($search, function ($query) use ($search) {
                return $query->where(function ($subQuery) use ($search) {
                    $subQuery->where('title', 'like', "%$search%")
                        ->orWhere('status', 'like', "%$search%");
                });
            });

        $tickets = $ticketsQuery->orderBy($sortBy, $sortDirection)
            ->paginate($perPage);

        return $tickets;
    }

    public function show($id)
    {
        $ticket = Ticket::findOrFail($id)->load(['dawarat.teacher.user', 'dawarat.level', 'student.user', 'dawarat.amphi.sections']);

        if (!$ticket) {
            return response()->json(['message' => 'Ticket not found'], 404);
        }

        return response()->json(['data' => $ticket], 200);
    }

    public function update(UpdateTicketRequest $request, $id)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated, $id) {
            $ticket = Ticket::findOrFail($id);
            if (!$ticket || $ticket->status === 'paid' || $ticket->status === 'canceled') {
                return response()->json(['message' => 'Ticket not found'], 404);
            }

            $newPrice = $validated['price'] ?? $ticket->price;
            $newDiscount = $validated['discount'] ?? $ticket->discount;

            $amount = (($ticket->price - $ticket->discount) - ($newPrice - $newDiscount));
            $user = $ticket->student?->user;
            if ($user) {
                $wallet = $user->wallet()->firstOrCreate([], ['balance' => 0]);
                $wallet->balance += $amount;
                $wallet->save();

                $user->transactions()->save(new Transaction([
                    "amount" => $amount,
                ]));
            }
            $updated = $ticket->update([
                'row' => array_key_exists('row', $validated) ? $validated['row'] : $ticket->row,
                'seat' => array_key_exists('seat', $validated) ? $validated['seat'] : $ticket->seat,
                'location' => array_key_exists('location', $validated) ? $validated['location'] : $ticket->location,
                'discount' => $newDiscount,
                'price' => $newPrice,
            ]);

            if ($updated) {
                return response()->json(['data' => $ticket], 200);
            }

            return response()->json(['message' => 'Failed to update Ticket'], 400);
        });
    }

    public function pay(PayTicketRequest $request, $id)
    {
        $validated = $request->validated();
        $allowedMethods = ['cash', 'bank_transfer', 'ccp', 'baridimob', 'wallet', 'other'];
        $rawMethod = (string) ($request->input('payment_method') ?: 'cash');
        $paymentMethod = in_array($rawMethod, $allowedMethods, true) ? $rawMethod : 'cash';

        return DB::transaction(function () use ($request, $validated, $id, $paymentMethod) {
            $ticket = Ticket::with(['student.user', 'dawarat.teacher.user'])->findOrFail($id);

            if ($ticket->status === 'paid') {
                return response()->json(['message' => 'Ticket is already paid.'], 422);
            }

            if ($ticket->status === 'canceled') {
                return response()->json(['message' => 'Canceled ticket cannot be paid.'], 422);
            }

            $updated = $ticket->update([
                'status' => 'paid',
            ]);

            $user = $ticket->student?->user;
            $dawarat = $ticket->dawarat;
            $schoolId = $ticket->school_id ?: $dawarat?->school_id ?: app(TenantContext::class)->schoolId();
            $departmentId = $dawarat?->department_id ?: app(TenantContext::class)->departmentId();

            $total = max(0, (float) $ticket->price - (float) $ticket->discount);
            $receipt = Receipt::create([
                'total' => $total,
                'type' => 'dawarat',
                'school_id' => $schoolId,
            ]);

            $employeeId = $validated['user']['id'] ?? $request->input('user.id') ?? auth('api')->id() ?? auth()->id();
            $employee = User::findOrFail($employeeId);
            $employee->receipts()->save($receipt);

            $ticketTeacherName = trim(($dawarat?->teacher?->user?->lastname ?? '') . ' ' . ($dawarat?->teacher?->user?->firstname ?? ''));
            $receipt->services()->save(ReceiptService::create([
                'discount' => $ticket->discount,
                'text' => trim('dawarat: ' . $ticketTeacherName . ' ' . ($dawarat?->module ?? '')),
                'qte' => 1,
                'price' => $ticket->price,
            ]));

            if ($user) {
                $user->receipts()->save($receipt);
                $wallet = $this->ledger->schoolWalletForUser($user, $schoolId);
                $wallet->balance += $total;
                $wallet->save();
            }

            $this->ledger->record([
                'user_id' => $user?->id ?? $employee->id,
                'school_id' => $schoolId,
                'department_id' => $departmentId,
                'actor_id' => $employee->id,
                'direction' => 'in',
                'type' => 'dawarat_ticket',
                'payment_method' => $paymentMethod,
                'amount' => $total,
                'reference_type' => 'ticket',
                'reference_id' => $ticket->id,
                'notes' => $validated['notes'] ?? trim('Dawarat ticket payment: ' . ($dawarat?->name ?? $dawarat?->module ?? $ticket->id)),
            ]);

            if ($updated) {
                return response()->json($receipt, 200);
            }

            return response()->json(['message' => 'Failed to pay Ticket'], 400);
        });
    }

    public function cancel(CancelTicketRequest $request, $id)
    {
        $request->validated();

        return DB::transaction(function () use ($id) {
            $ticket = Ticket::findOrFail($id);

            if (!$ticket) {
                return response()->json(['message' => 'Ticket not found'], 404);
            }

            if ($ticket->status !== 'paid' && $ticket->status !== 'canceled') {
                $updated = $ticket->update([
                    'status' => 'canceled'
                ]);
            } else if ($ticket->status !== 'paid') {
                return response()->json(['message' => 'Ticket already canceled'], 400);
            } else {
                return response()->json(['message' => 'Ticket is paid'], 400);
            }

            if ($updated) {
                return response()->json(['data' => $ticket], 200);
            }

            return response()->json(['message' => 'Failed to update Ticket'], 400);
        });
    }

    public function destroy($id)
    {
        return DB::transaction(function () use ($id) {
            $ticket = Ticket::findOrFail($id);

            if (!$ticket) {
                return response()->json(['message' => 'Ticket not found'], 404);
            }

            $deleted = $ticket->delete();

            if ($deleted) {
                return response()->json(['message' => 'Ticket deleted successfully'], 204);
            }

            return response()->json(['message' => 'Failed to delete Ticket'], 400);
        });
    }
}
