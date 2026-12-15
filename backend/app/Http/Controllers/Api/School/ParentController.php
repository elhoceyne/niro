<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\School\AddParentStudentRequest;
use App\Mail\WelcomeEmail;
use App\Models\Checkout;
use App\Models\Group;
use App\Models\Receipt;
use App\Models\School;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\User;
use App\Models\Wallet;
use App\Services\TenantContext;
use App\Services\TransactionLedgerService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ParentController extends Controller
{
    use ValidatesSorting;

    public function index(Request $request)
    {
        $request->validate([
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'perPage' => ['nullable', 'integer'],
            'search' => ['nullable', 'string'],
            'gender' => ['nullable', 'in:male,female'],
        ]);
        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['firstname', 'lastname', 'email', 'gender', 'address', 'birthplace', 'birthdate', 'created_at', 'updated_at']
        );
        $perPage = $request->query('perPage', 10);
        $search = $request->query('search', '');
        $gender = $request->query('gender', '');

        $schoolScopeId = app(TenantContext::class)->schoolId()
            ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);

        $parentsQuery = Supervisor::join('users', 'supervisors.user_id', '=', 'users.id')
            ->select('supervisors.*', "users.$sortBy as sorted_column")
            ->when($schoolScopeId, function ($q) use ($schoolScopeId) {
                $q->where(function ($sub) use ($schoolScopeId) {
                    $sub->where('users.school_id', $schoolScopeId)
                        ->orWhereExists(function ($pivot) use ($schoolScopeId) {
                            $pivot->selectRaw('1')
                                ->from('school_user')
                                ->whereColumn('school_user.user_id', 'users.id')
                                ->where('school_user.school_id', $schoolScopeId);
                        });
                });
            })
            ->when($search, function ($query) use ($search) {
                return $query->where(function ($subQuery) use ($search) {
                    $subQuery->where('firstname', 'like', "%$search%")
                        ->orWhere('lastname', 'like', "%$search%")
                        ->orWhere('email', 'like', "%$search%");
                });
            });

        $parentsQuery->when($gender, function ($query) use ($gender) {
            return $query->where('gender', $gender);
        });

        $parents = $parentsQuery->orderByRaw("LOWER(sorted_column) $sortDirection")
            ->with(['user'])
            ->paginate($perPage);

        return $parents;
    }

    public function show($id)
    {
        $parent = Supervisor::with(['user', 'students.user'])->findOrFail($id);

        return $parent;
    }

    public function add_student(AddParentStudentRequest $request)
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
                            'role' => 'student',
                            'is_default' => false,
                        ],
                    ]);
                }
                if (! $user->student) {
                    $user->student()->save(new Student());
                }
                return response()->json(200);
            }

            $password = Str::upper(Str::random(6));
            $user = User::create([
                'email' => $validated['email'],
                'firstname' => $validated['firstname'],
                'lastname' => $validated['lastname'],
                'address' => $validated['address'],
                'birthplace' => $validated['birthplace'],
                'birthdate' => $validated['birthdate'],
                'role' => "student",
                'gender' => $validated['gender'],
                'school_id' => $activeSchoolId,
                'department_id' => $activeDepartmentId,
                'password' => Hash::make($password),
            ]);
            if ($activeSchoolId) {
                $user->schools()->syncWithoutDetaching([
                    $activeSchoolId => [
                        'department_id' => $activeDepartmentId,
                        'role' => 'student',
                        'is_default' => true,
                    ],
                ]);
            }
            $user->student()->save(new Student());

            $user->phone_numbers()->delete();
            $user->phone_numbers()->createMany(
                collect($validated['phone_numbers'] ?? [])
                    ->map(fn ($phone) => ['value' => $phone])
                    ->toArray()
            );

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
                    'gender' => $validated['gender'],
                ];
                $user->save();
                Mail::to($user)->queue(new WelcomeEmail($mailData));
            } catch (\Throwable $th) {
            }

            return response()->json(200);
        });
    }

    public function students($id = null)
    {
        $supervisor = $id
            ? (Supervisor::with('students.user')->find($id)
                ?? Supervisor::with('students.user')->where('user_id', $id)->first())
            : auth('api')->user()?->supervisor()->with('students.user')->first();

        if (!$supervisor) {
            abort(404, 'Parent not found.');
        }

        return response()->json($supervisor->students->pluck('user')->filter()->values(), 200);
    }

    /**
     * Cross-school read + pay perspective for the authenticated parent.
     * Schools NEVER see other schools' data; only the parent sees all linked children across schools.
     */
    public function portal(Request $request)
    {
        $authUser = auth('api')->user() ?? $request->user();
        if (! $authUser instanceof User) {
            abort(401, 'Unauthorized');
        }

        $supervisor = Supervisor::with([
            'students.user',
            'students.level',
        ])->where('user_id', $authUser->id)->first();

        $parentWallet = $this->globalParentWallet($authUser);

        if (! $supervisor) {
            return response()->json([
                'parent' => [
                    'id' => $authUser->id,
                    'firstname' => $authUser->firstname,
                    'lastname' => $authUser->lastname,
                    'email' => $authUser->email,
                ],
                'parent_wallet' => [
                    'id' => $parentWallet->id,
                    'balance' => (int) $parentWallet->balance,
                ],
                'children' => [],
            ], 200);
        }

        $ledger = app(TransactionLedgerService::class);
        $children = [];

        foreach ($supervisor->students as $student) {
            if (! $student->user) {
                continue;
            }

            $enrolledGroups = $student->groups()
                ->withoutGlobalScope('tenant')
                ->with([
                    'school:id,name,slug,logo_url',
                    'teacher.user:id,firstname,lastname',
                    'level' => fn ($q) => $q->withoutGlobalScope('tenant'),
                ])
                ->get();

            $checkouts = Checkout::withoutGlobalScope('tenant')
                ->where('student_id', $student->id)
                ->with(['group' => fn ($q) => $q->withoutGlobalScope('tenant')->select(['id', 'name', 'module', 'type', 'school_id'])])
                ->orderByDesc('month')
                ->orderByDesc('created_at')
                ->get();

            $presences = $student->presences()
                ->withoutGlobalScope('tenant')
                ->with(['group' => fn ($q) => $q->withoutGlobalScope('tenant')->select(['id', 'name', 'school_id'])])
                ->orderByDesc('presences.starts_at')
                ->limit(30)
                ->get();

            $schoolIds = collect()
                ->merge($enrolledGroups->pluck('school_id'))
                ->merge($checkouts->pluck('school_id'))
                ->when($student->user->school_id, fn ($c) => $c->push($student->user->school_id))
                ->filter()
                ->unique()
                ->values();

            $schoolsMap = School::query()
                ->whereIn('id', $schoolIds)
                ->get(['id', 'name', 'slug', 'logo_url'])
                ->keyBy('id');

            $schoolSections = $schoolIds->map(function ($sid) use ($schoolsMap, $student, $enrolledGroups, $checkouts, $presences, $ledger): array {
                $school = $schoolsMap->get($sid);
                $wallet = $ledger->schoolWalletForUser($student->user, (string) $sid);
                $sGroups = $enrolledGroups->where('school_id', $sid)->values();
                $sCheckouts = $checkouts->where('school_id', $sid)->values();
                $sPresences = $presences->filter(fn ($p) => (string) ($p->group?->school_id ?? '') === (string) $sid)->values();

                $totalDebt = round((float) $sCheckouts->sum(fn ($c) => max(0, (float) $c->price - (float) $c->discount - (float) $c->paid_price)), 2);

                return [
                    'school' => [
                        'id' => (string) $sid,
                        'name' => $school?->name ?? 'School',
                        'slug' => $school?->slug,
                        'logo_url' => $school?->logo_url,
                    ],
                    'wallet' => [
                        'id' => $wallet->id,
                        'balance' => (int) $wallet->balance,
                        'auto_checkout' => (bool) $wallet->auto_checkout,
                    ],
                    'total_debt' => $totalDebt,
                    'groups' => $sGroups->map(fn ($g): array => [
                        'id' => $g->id,
                        'name' => $g->name,
                        'module' => $g->module,
                        'teacher_name' => trim(($g->teacher?->user?->firstname ?? '') . ' ' . ($g->teacher?->user?->lastname ?? '')),
                        'status' => $g->pivot->status ?? 'active',
                        'debt' => (float) ($g->pivot->debt ?? 0),
                        'nb_session_left' => (int) ($g->pivot->nb_session ?? 0),
                    ])->values()->all(),
                    'checkouts' => $sCheckouts->map(fn ($c): array => [
                        'id' => $c->id,
                        'group_id' => $c->group_id,
                        'group_name' => $c->group?->name ?: ($c->group?->module ?: '—'),
                        'month' => (int) $c->month,
                        'price' => (float) $c->price,
                        'discount' => (float) $c->discount,
                        'paid_price' => (float) $c->paid_price,
                        'remaining' => round(max(0, (float) $c->price - (float) $c->discount - (float) $c->paid_price), 2),
                        'status' => $c->status,
                        'payment_method' => $c->payment_method,
                    ])->values()->all(),
                    'recent_presences' => $sPresences->take(10)->map(fn ($p): array => [
                        'id' => $p->id,
                        'group_name' => $p->group?->name ?: '—',
                        'starts_at' => $p->starts_at,
                        'status' => $p->pivot->status ?? 'absent',
                    ])->values()->all(),
                ];
            })->values()->all();

            $children[] = [
                'student_id' => $student->id,
                'user_id' => $student->user_id,
                'firstname' => $student->user->firstname,
                'lastname' => $student->user->lastname,
                'email' => $student->user->email,
                'level_label' => trim(($student->level?->education ?? '') . ' ' . ($student->level?->year ?? '') . ' ' . ($student->level?->specialty ?? '')),
                'schools' => $schoolSections,
            ];
        }

        return response()->json([
            'parent' => [
                'id' => $authUser->id,
                'firstname' => $authUser->firstname,
                'lastname' => $authUser->lastname,
                'email' => $authUser->email,
            ],
            'parent_wallet' => [
                'id' => $parentWallet->id,
                'balance' => (int) $parentWallet->balance,
            ],
            'children' => $children,
        ], 200);
    }

    public function depositChildWallet(Request $request)
    {
        $authUser = auth('api')->user() ?? $request->user();
        if (! $authUser instanceof User) {
            abort(401, 'Unauthorized');
        }

        $validated = $request->validate([
            'student_id' => ['nullable', 'uuid', 'exists:students,id'],
            'school_id' => ['nullable', 'uuid', 'exists:schools,id'],
            'amount' => ['required', 'integer', 'gt:0'],
            'payment_method' => ['nullable', 'string', 'in:cash,baridimob,ccp,bank_transfer,card,other'],
            'auto_settle' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $ledger = app(TransactionLedgerService::class);
        $method = $validated['payment_method'] ?? 'baridimob';

        // Single Global Parent Wallet deposit when student_id / school_id are omitted
        if (empty($validated['student_id']) || empty($validated['school_id'])) {
            $pw = DB::transaction(function () use ($authUser, $validated, $ledger, $method) {
                $wallet = $this->globalParentWallet($authUser);
                $locked = Wallet::query()->lockForUpdate()->findOrFail($wallet->id);
                $locked->balance = (int) $locked->balance + (int) $validated['amount'];
                $locked->save();

                $tx = $ledger->record([
                    'user_id' => $authUser->id,
                    'school_id' => null,
                    'department_id' => null,
                    'actor_id' => $authUser->id,
                    'direction' => 'in',
                    'type' => 'parent_wallet_deposit',
                    'payment_method' => $method,
                    'amount' => (int) $validated['amount'],
                    'reference_type' => 'wallet',
                    'reference_id' => $locked->id,
                    'notes' => $validated['notes'] ?? 'Global parent wallet top-up',
                ]);
                if ($tx->school_id !== null) {
                    $tx->forceFill(['school_id' => null, 'department_id' => null])->save();
                }

                return $locked->fresh();
            });

            return response()->json([
                'message' => 'Global parent wallet topped up.',
                'parent_wallet' => $pw,
                'wallet' => $pw,
            ], 200);
        }

        $supervisor = Supervisor::where('user_id', $authUser->id)->firstOrFail();
        $isChild = $supervisor->students()->whereKey($validated['student_id'])->exists();
        if (! $isChild && $authUser->role !== 'admin') {
            abort(403, 'You can only manage wallets for your linked children.');
        }

        $student = Student::with('user')->findOrFail($validated['student_id']);
        if (! $student->user || ! $student->user->belongsToSchool($validated['school_id'])) {
            abort(403, 'Student does not belong to this school.');
        }

        $result = DB::transaction(function () use ($student, $validated, $authUser, $ledger, $method) {
            $wallet = $ledger->schoolWalletForUser($student->user, $validated['school_id']);
            $locked = Wallet::query()->lockForUpdate()->findOrFail($wallet->id);
            $locked->balance = (int) $locked->balance + (int) $validated['amount'];
            $locked->save();

            $ledger->record([
                'user_id' => $student->user->id,
                'school_id' => $validated['school_id'],
                'actor_id' => $authUser->id,
                'direction' => 'in',
                'type' => 'wallet_deposit',
                'payment_method' => $method,
                'amount' => (int) $validated['amount'],
                'reference_type' => 'wallet',
                'reference_id' => $locked->id,
                'notes' => $validated['notes'] ?? 'Parent wallet deposit',
            ]);

            $autoSettlement = null;
            if (! empty($validated['auto_settle'])) {
                $autoSettlement = $ledger->autoSettlePendingCheckouts($student, $validated['school_id'], $authUser);
            }

            return [
                'wallet' => $locked->fresh(),
                'auto_settlement' => $autoSettlement,
            ];
        });

        return response()->json([
            'message' => 'Child wallet topped up.',
            'wallet' => $result['wallet'],
            'auto_settlement' => $result['auto_settlement'],
        ], 200);
    }

    public function allocateToChildSchool(Request $request)
    {
        $authUser = auth('api')->user() ?? $request->user();
        if (! $authUser instanceof User) {
            abort(401, 'Unauthorized');
        }

        $validated = $request->validate([
            'student_id' => ['required', 'uuid', 'exists:students,id'],
            'school_id' => ['required', 'uuid', 'exists:schools,id'],
            'amount' => ['required', 'integer', 'gt:0'],
            'auto_settle' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $supervisor = Supervisor::where('user_id', $authUser->id)->firstOrFail();
        $isChild = $supervisor->students()->whereKey($validated['student_id'])->exists();
        if (! $isChild && $authUser->role !== 'admin') {
            abort(403, 'You can only allocate funds to your linked children.');
        }

        $student = Student::with('user')->findOrFail($validated['student_id']);
        if (! $student->user || ! $student->user->belongsToSchool($validated['school_id'])) {
            abort(403, 'Student does not belong to this school.');
        }

        $ledger = app(TransactionLedgerService::class);
        $amount = (int) $validated['amount'];

        $result = DB::transaction(function () use ($authUser, $student, $validated, $ledger, $amount) {
            $pw = $this->globalParentWallet($authUser);
            $lockedParentWallet = Wallet::query()->lockForUpdate()->findOrFail($pw->id);
            if ((int) $lockedParentWallet->balance < $amount) {
                abort(422, 'Insufficient global parent wallet balance.');
            }
            $lockedParentWallet->balance = (int) $lockedParentWallet->balance - $amount;
            $lockedParentWallet->save();

            $txOut = $ledger->record([
                'user_id' => $authUser->id,
                'school_id' => null,
                'department_id' => null,
                'actor_id' => $authUser->id,
                'direction' => 'out',
                'type' => 'parent_wallet_transfer',
                'payment_method' => 'parent_wallet',
                'amount' => $amount,
                'reference_type' => 'wallet',
                'reference_id' => $lockedParentWallet->id,
                'notes' => 'Allocated from parent wallet to school',
            ]);
            if ($txOut->school_id !== null) {
                $txOut->forceFill(['school_id' => null, 'department_id' => null])->save();
            }

            $childWallet = $ledger->schoolWalletForUser($student->user, $validated['school_id']);
            $lockedChild = Wallet::query()->lockForUpdate()->findOrFail($childWallet->id);
            $lockedChild->balance = (int) $lockedChild->balance + $amount;
            $lockedChild->save();

            $ledger->record([
                'user_id' => $student->user->id,
                'school_id' => $validated['school_id'],
                'actor_id' => $authUser->id,
                'direction' => 'in',
                'type' => 'wallet_deposit',
                'payment_method' => 'parent_wallet',
                'amount' => $amount,
                'reference_type' => 'wallet',
                'reference_id' => $lockedChild->id,
                'notes' => $validated['notes'] ?? 'Parent wallet transfer',
            ]);

            $autoSettlement = null;
            if (! empty($validated['auto_settle'])) {
                $autoSettlement = $ledger->autoSettlePendingCheckouts($student, $validated['school_id'], $authUser);
            }

            return [
                'parent_wallet' => $lockedParentWallet->fresh(),
                'child_wallet' => $lockedChild->fresh(),
                'auto_settlement' => $autoSettlement,
            ];
        });

        return response()->json([
            'message' => 'Funds transferred from parent wallet to child school wallet.',
            'parent_wallet' => $result['parent_wallet'],
            'child_wallet' => $result['child_wallet'],
            'auto_settlement' => $result['auto_settlement'],
        ], 200);
    }

    public function payChildCheckouts(Request $request)
    {
        $authUser = auth('api')->user() ?? $request->user();
        if (! $authUser instanceof User) {
            abort(401, 'Unauthorized');
        }

        $validated = $request->validate([
            'student_id' => ['required', 'uuid', 'exists:students,id'],
            'school_id' => ['required', 'uuid', 'exists:schools,id'],
            'checkout_ids' => ['required', 'array', 'min:1'],
            'checkout_ids.*' => ['required', 'uuid'],
            'payment_method' => ['nullable', 'string', 'in:parent_wallet,wallet,baridimob,ccp,bank_transfer,card,cash,other'],
        ]);

        $supervisor = Supervisor::where('user_id', $authUser->id)->firstOrFail();
        $isChild = $supervisor->students()->whereKey($validated['student_id'])->exists();
        if (! $isChild && $authUser->role !== 'admin') {
            abort(403, 'You can only pay checkouts for your linked children.');
        }

        $student = Student::with('user')->findOrFail($validated['student_id']);
        $method = $validated['payment_method'] ?? 'wallet';
        $ledger = app(TransactionLedgerService::class);

        $result = DB::transaction(function () use ($validated, $student, $authUser, $method, $ledger) {
            $checkouts = Checkout::withoutGlobalScope('tenant')
                ->with(['group.teacher.user'])
                ->where('school_id', $validated['school_id'])
                ->where('student_id', $student->id)
                ->whereIn('id', $validated['checkout_ids'])
                ->where('status', '!=', 'paid')
                ->lockForUpdate()
                ->get();

            if ($checkouts->isEmpty()) {
                abort(422, 'No pending checkouts selected.');
            }

            $totalDue = round((float) $checkouts->sum(fn ($c) => max(0, (float) $c->price - (float) $c->discount - (float) $c->paid_price)), 2);

            if ($method === 'parent_wallet' && $totalDue > 0) {
                $pw = $this->globalParentWallet($authUser);
                $lockedParentWallet = Wallet::query()->lockForUpdate()->findOrFail($pw->id);
                if ((int) $lockedParentWallet->balance < (int) round($totalDue)) {
                    abort(422, 'Insufficient global parent wallet balance.');
                }
                $lockedParentWallet->balance = (int) $lockedParentWallet->balance - (int) round($totalDue);
                $lockedParentWallet->save();

                $txOut = $ledger->record([
                    'user_id' => $authUser->id,
                    'school_id' => null,
                    'department_id' => null,
                    'actor_id' => $authUser->id,
                    'direction' => 'out',
                    'type' => 'parent_wallet_checkout',
                    'payment_method' => 'parent_wallet',
                    'amount' => $totalDue,
                    'reference_type' => 'student',
                    'reference_id' => $student->id,
                    'notes' => 'Paid checkouts from global parent wallet',
                ]);
                if ($txOut->school_id !== null) {
                    $txOut->forceFill(['school_id' => null, 'department_id' => null])->save();
                }
            } elseif ($method === 'wallet' && $totalDue > 0) {
                $wallet = $ledger->schoolWalletForUser($student->user, $validated['school_id']);
                $locked = Wallet::query()->lockForUpdate()->findOrFail($wallet->id);
                if ((int) $locked->balance < (int) round($totalDue)) {
                    abort(422, 'Insufficient child wallet balance.');
                }
                $locked->balance = (int) $locked->balance - (int) round($totalDue);
                $locked->save();
            }

            $receipt = Receipt::create([
                'total' => $totalDue,
                'type' => 'parent_checkout',
                'employee_id' => $authUser->id,
                'user_id' => $student->user->id,
                'school_id' => $validated['school_id'],
            ]);

            foreach ($checkouts as $checkout) {
                $due = max(0, round((float) $checkout->price - (float) $checkout->discount - (float) $checkout->paid_price, 2));
                if ($due <= 0) {
                    continue;
                }

                $checkout->paid_price = round((float) $checkout->paid_price + $due, 2);
                $checkout->payment_method = $method;
                $checkout->pay_date = Carbon::now();
                $checkout->status = 'paid';
                $checkout->save();

                $group = $checkout->group;
                if ($group) {
                    $pivot = $group->students()->withoutGlobalScope('tenant')->whereKey($student->id)->first()?->pivot;
                    if ($pivot) {
                        $group->students()->updateExistingPivot($student->id, [
                            'nb_session' => (int) $pivot->nb_session + (int) $checkout->nb_session,
                            'debt' => max(0, (float) $pivot->debt - $due),
                        ]);
                    }
                    if ($group->teacher?->user) {
                        $tShare = $due * (float) $checkout->teacher_percentage / 100;
                        if ($tShare > 0) {
                            $tWallet = $ledger->schoolWalletForUser($group->teacher->user, $validated['school_id']);
                            $tWallet->balance = (int) $tWallet->balance + (int) round($tShare);
                            $tWallet->save();
                        }
                    }
                }

                $receipt->services()->create([
                    'text' => trim(($group?->name ?? 'Group') . ' — M' . $checkout->month),
                    'price' => $due,
                ]);

                $ledger->record([
                    'user_id' => $student->user->id,
                    'school_id' => $validated['school_id'],
                    'department_id' => $group?->department_id,
                    'actor_id' => $authUser->id,
                    'direction' => 'in',
                    'type' => 'group_checkout',
                    'payment_method' => $method,
                    'amount' => $due,
                    'reference_type' => 'checkout',
                    'reference_id' => $checkout->id,
                    'notes' => 'Paid by parent (' . $method . ')',
                ]);
            }

            return $receipt->load('services');
        });

        return response()->json([
            'message' => 'Child checkouts paid successfully.',
            'receipt' => $result,
            'parent_wallet' => $this->globalParentWallet($authUser)->fresh(),
        ], 200);
    }

    private function globalParentWallet(User $parent): Wallet
    {
        $existing = Wallet::query()
            ->where('user_id', $parent->id)
            ->whereNull('school_id')
            ->first();

        if ($existing) {
            return $existing;
        }

        return Wallet::create([
            'user_id' => $parent->id,
            'school_id' => null,
            'balance' => 0,
            'auto_checkout' => true,
        ]);
    }
}
