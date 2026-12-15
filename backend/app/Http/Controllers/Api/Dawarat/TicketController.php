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

    private function assertSeatAvailable(
        string $dawaratId,
        ?string $seatKey,
        ?int $row,
        ?int $seat,
        ?string $ignoreTicketId = null
    ): void {
        if ($seatKey === null && ($row === null || $seat === null)) {
            return;
        }

        $conflictQuery = Ticket::withoutGlobalScope('tenant')
            ->where('dawarat_id', $dawaratId)
            ->where('status', '!=', 'canceled')
            ->when($ignoreTicketId, fn ($q) => $q->where('id', '!=', $ignoreTicketId))
            ->where(function ($q) use ($seatKey, $row, $seat) {
                if ($seatKey !== null && $seatKey !== '') {
                    $q->where('seat_key', $seatKey);
                    if ($row !== null && $seat !== null) {
                        $q->orWhere(function ($coord) use ($row, $seat) {
                            $coord->where('row', $row)->where('seat', $seat);
                        });
                    }
                } else {
                    $q->where('row', $row)->where('seat', $seat);
                }
            })
            ->lockForUpdate();

        if ($conflictQuery->exists()) {
            abort(409, 'This seat is already booked. Please select another available seat.');
        }
    }

    public function createGuest(GuestTicketRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated) {
            $dawarat = Group::withoutGlobalScope('tenant')
                ->with(['teacher.user', 'level', 'amphi'])
                ->findOrFail($validated['dawarat_id']);

            $row = array_key_exists('row', $validated) && $validated['row'] !== null ? (int) $validated['row'] : null;
            $seat = array_key_exists('seat', $validated) && $validated['seat'] !== null ? (int) $validated['seat'] : null;
            $seatKey = ! empty($validated['seat_key']) ? (string) $validated['seat_key'] : null;

            $this->assertSeatAvailable($dawarat->id, $seatKey, $row, $seat);

            $user = User::query()->where('email', $validated['email'])->first();
            if (! $user) {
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
                    'school_id' => $dawarat->school_id,
                    'department_id' => $dawarat->department_id,
                ]);
                $user->phone_numbers()->createMany(
                    collect($validated['phone_numbers'] ?? [])
                        ->map(fn ($phone) => ['value' => $phone])
                        ->toArray()
                );
                $level = Level::withoutGlobalScope('tenant')->findOrFail($validated['level_id']);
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
                    Mail::to($user)->queue(new WelcomeEmail($mailData));
                } catch (\Throwable $th) {
                }
            } else {
                $student = $user->student;
                if (! $student) {
                    $student = new Student();
                    $user->student()->save($student);
                    $level = Level::withoutGlobalScope('tenant')->find($validated['level_id']);
                    if ($level) {
                        $level->students()->save($student);
                    }
                }
                if ($dawarat->school_id && ! $user->belongsToSchool($dawarat->school_id)) {
                    $user->schools()->syncWithoutDetaching([
                        $dawarat->school_id => [
                            'role' => 'student',
                            'department_id' => $dawarat->department_id,
                        ],
                    ]);
                }
            }

            $teacherName = trim(($dawarat->teacher?->user?->lastname ?? '') . ' ' . ($dawarat->teacher?->user?->firstname ?? ''));
            $levelLabel = trim(($dawarat->level?->year ?? '') . ' ' . ($dawarat->level?->education ?? '') . ' ' . ($dawarat->level?->specialty ?? ''));
            $ticket = Ticket::create([
                'school_id' => $dawarat->school_id,
                'row' => $row,
                'seat' => $seat,
                'seat_key' => $seatKey,
                'seat_label' => $validated['seat_label'] ?? null,
                'level_name' => $validated['level_name'] ?? null,
                'section_name' => $validated['section_name'] ?? null,
                'location' => $dawarat->amphi->location ?? null,
                'discount' => 0,
                'title' => 'dawarat: ' . $teacherName . '\nsubject: ' . $dawarat->module . '\nlevel: ' . $levelLabel,
                'date' => $dawarat->sessions()->orderBy('starts_at', 'desc')->first()?->starts_at,
                'price' => $dawarat->price_per_month,
            ]);
            $student->tickets()->save($ticket);
            $dawarat->tickets()->save($ticket);

            $amount = -($ticket->price - $ticket->discount);
            if ($user) {
                $wallet = $this->ledger->schoolWalletForUser($user, $dawarat->school_id);
                $wallet->balance += $amount;
                $wallet->save();
            }

            return response()->json(['data' => $ticket], 201);
        });
    }

    public function create(StoreTicketRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated) {
            $student = Student::findOrFail($validated['student_id']);
            $dawarat = Group::with(['teacher.user', 'level', 'amphi'])->findOrFail($validated['dawarat_id']);

            $row = array_key_exists('row', $validated) && $validated['row'] !== null ? (int) $validated['row'] : null;
            $seat = array_key_exists('seat', $validated) && $validated['seat'] !== null ? (int) $validated['seat'] : null;
            $seatKey = ! empty($validated['seat_key']) ? (string) $validated['seat_key'] : null;

            $this->assertSeatAvailable($dawarat->id, $seatKey, $row, $seat);

            $teacherName = trim(($dawarat->teacher?->user?->lastname ?? '') . ' ' . ($dawarat->teacher?->user?->firstname ?? ''));
            $levelLabel = trim(($dawarat->level?->year ?? '') . ' ' . ($dawarat->level?->education ?? '') . ' ' . ($dawarat->level?->specialty ?? ''));
            $ticket = Ticket::create([
                'school_id' => $dawarat->school_id,
                'row' => $row,
                'seat' => $seat,
                'seat_key' => $seatKey,
                'seat_label' => $validated['seat_label'] ?? null,
                'level_name' => $validated['level_name'] ?? null,
                'section_name' => $validated['section_name'] ?? null,
                'location' => $validated['location'] ?? ($dawarat->amphi->location ?? null),
                'discount' => $validated['discount'] ?? 0,
                'title' => 'dawarat: ' . $teacherName . '\nsubject: ' . $dawarat->module . '\nlevel: ' . $levelLabel,
                'date' => $dawarat->sessions()->orderBy('starts_at', 'desc')->first()?->starts_at,
                'price' => $dawarat->price_per_month,
            ]);
            $student->tickets()->save($ticket);
            $dawarat->tickets()->save($ticket);

            $amount = -($ticket->price - $ticket->discount);
            $user = $student->user;
            if ($user) {
                $wallet = $this->ledger->schoolWalletForUser($user, $dawarat->school_id);
                $wallet->balance += $amount;
                $wallet->save();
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

            $nextRow = array_key_exists('row', $validated) ? ($validated['row'] !== null ? (int) $validated['row'] : null) : $ticket->row;
            $nextSeat = array_key_exists('seat', $validated) ? ($validated['seat'] !== null ? (int) $validated['seat'] : null) : $ticket->seat;
            $nextSeatKey = array_key_exists('seat_key', $validated) ? $validated['seat_key'] : $ticket->seat_key;

            if ($ticket->dawarat_id) {
                $this->assertSeatAvailable($ticket->dawarat_id, $nextSeatKey, $nextRow, $nextSeat, $ticket->id);
            }

            $newPrice = $validated['price'] ?? $ticket->price;
            $newDiscount = $validated['discount'] ?? $ticket->discount;

            $amount = (($ticket->price - $ticket->discount) - ($newPrice - $newDiscount));
            $user = $ticket->student?->user;
            if ($user) {
                $wallet = $this->ledger->schoolWalletForUser($user, $ticket->school_id);
                $wallet->balance += $amount;
                $wallet->save();
            }
            $updated = $ticket->update([
                'row' => $nextRow,
                'seat' => $nextSeat,
                'seat_key' => $nextSeatKey,
                'seat_label' => array_key_exists('seat_label', $validated) ? $validated['seat_label'] : $ticket->seat_label,
                'level_name' => array_key_exists('level_name', $validated) ? $validated['level_name'] : $ticket->level_name,
                'section_name' => array_key_exists('section_name', $validated) ? $validated['section_name'] : $ticket->section_name,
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
