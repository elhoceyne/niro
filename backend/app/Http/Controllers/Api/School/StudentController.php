<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\School\StudentGroupAddRequest;
use App\Models\Checkout;
use App\Models\Group;
use App\Models\Level;
use App\Models\Student;
use App\Models\Transaction;
use App\Services\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StudentController extends Controller
{
    use ValidatesSorting;

    private function currentTenantSchoolId(): ?string
    {
        return app(TenantContext::class)->schoolId();
    }

    private function assertCanAccessStudent(Request $request, Student $student): void
    {
        $authUser = $request->user();
        if (! $authUser || $authUser->role === 'admin') {
            return;
        }

        $allowedSchoolId = $this->currentTenantSchoolId() ?? $authUser->school_id;
        if ($allowedSchoolId && $student->user && ! $student->user->belongsToSchool((string) $allowedSchoolId)) {
            abort(403, 'Forbidden');
        }
    }

    public function index(Request $request)
    {
        $request->validate([
            'perPage' => ['nullable', 'integer', 'min:1'],
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'search' => ['nullable', 'string'],
            'level_id' => ['nullable'],
            'school_id' => ['nullable', 'string'],
            'gender' => ['nullable', 'string', 'in:male,female'],
        ]);
        $perPage = $request->query('perPage', 10);
        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['firstname', 'lastname', 'email', 'gender', 'address', 'birthplace', 'birthdate', 'created_at', 'updated_at']
        );
        $search = $request->query('search', "");
        $levelId = $request->query('level_id');
        $gender = $request->query('gender', '');

        $query = Student::query();
        $level = Level::find($levelId);
        if ($level) {
            $query = $level->students();
        }

        $requestedSchoolId = $request->user()?->role === 'admin'
            ? $request->query('school_id')
            : null;
        $schoolScopeId = $this->currentTenantSchoolId()
            ?? ($requestedSchoolId ? (string) $requestedSchoolId : null)
            ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);

        $students = $query->join('users', 'students.user_id', '=', 'users.id')
            ->whereNull('users.deleted_at')
            ->select('students.*', "users.$sortBy as sorted_column")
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
            ->where(function ($query) use ($gender, $search) {
                $query->where('users.gender', 'like', "%$gender%")
                    ->where(function ($subQuery) use ($search) {
                        $subQuery->whereRaw('LOWER(users.firstname) LIKE ?', ["%$search%"])
                            ->orWhereRaw('LOWER(users.lastname) LIKE ?', ["%$search%"])
                            ->orWhereRaw('LOWER(users.email) LIKE ?', ["%$search%"]);
                    });
            })
            ->orderByRaw("LOWER(sorted_column) $sortDirection")
            ->with([
                'level',
                'user',
                'fee_inscription' => fn ($q) => $schoolScopeId ? $q->where('fee_inscriptions.school_id', $schoolScopeId) : $q,
                'groups' => fn ($q) => $schoolScopeId ? $q->withoutGlobalScope('tenant')->where('groups.school_id', $schoolScopeId) : $q,
                'checkouts' => fn ($q) => $schoolScopeId ? $q->withoutGlobalScope('tenant')->where('checkouts.school_id', $schoolScopeId) : $q,
            ])
            ->when($perPage !== 'all', function ($query) use ($perPage) {
                return $query->paginate($perPage);
            }, function ($query) {
                return $query->get();
            });

        return $students;
    }

    public function show(Request $request, $id)
    {
        $includes = array_filter(array_map('trim', explode(',', (string) $request->query('include', ''))));
        $requestedSchoolId = $request->user()?->role === 'admin'
            ? $request->query('school_id')
            : null;
        $schoolScopeId = $this->currentTenantSchoolId()
            ?? ($requestedSchoolId ? (string) $requestedSchoolId : null)
            ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);

        $student = Student::with('user')->findOrFail($id);
        $this->assertCanAccessStudent($request, $student);

        $relations = in_array('full', $includes, true)
            ? [
                'level',
                'user',
                'user.receipts' => fn ($q) => $schoolScopeId ? $q->where('receipts.school_id', $schoolScopeId) : $q,
                'user.receipts.employee',
                'groups' => fn ($q) => $schoolScopeId ? $q->where('groups.school_id', $schoolScopeId) : $q,
                'groups.teacher.user',
                'groups.level',
                'checkouts' => fn ($q) => $schoolScopeId ? $q->where('checkouts.school_id', $schoolScopeId) : $q,
                'checkouts.group',
                'fee_inscription' => fn ($q) => $schoolScopeId ? $q->where('fee_inscriptions.school_id', $schoolScopeId) : $q,
                'tickets' => fn ($q) => $schoolScopeId ? $q->where('tickets.school_id', $schoolScopeId) : $q,
                'tickets.dawarat',
                'mark_sheets.marks',
                'supervisor.user',
            ]
            : [
                'level',
                'user',
                'user.receipts' => fn ($q) => $schoolScopeId ? $q->where('receipts.school_id', $schoolScopeId) : $q,
                'user.receipts.employee',
                'groups' => fn ($q) => $schoolScopeId ? $q->where('groups.school_id', $schoolScopeId) : $q,
                'groups.teacher.user',
            ];

        $student->load($relations);
        return $student;
    }

    public function student_group_add(StudentGroupAddRequest $request, $student_id)
    {
        $groups = $request->validated('groups');

        return DB::transaction(function () use ($request, $groups, $student_id) {
            $student = Student::with('user.wallet')->findOrFail($student_id);
            $this->assertCanAccessStudent($request, $student);
            $user = $student->user;
            if (! $user || $user->email_verified_at === null) {
                abort(422, 'Student account must be activated before enrolling in a group.');
            }
            $wallet = $user->wallet()->firstOrCreate([], ['balance' => 0]);
            $authUser = $request->user();

            foreach ($groups as $group) {
                $group = (object) $group;
                $groupModel = Group::withoutGlobalScope('tenant')->findOrFail($group->id);
                if ($authUser && $authUser->role !== 'admin') {
                    $allowedSchoolId = $this->currentTenantSchoolId() ?? $authUser->school_id;
                    if ($allowedSchoolId && $groupModel->school_id && (string) $groupModel->school_id !== (string) $allowedSchoolId) {
                        abort(403, 'Forbidden');
                    }
                }

                $nbSessions = max(1, (int) ($group->nb_session ?? $groupModel->nb_session ?? 1));
                $restSessions = max(0, (int) ($group->rest_session ?? 0));
                $discount = (float) ($group->discount ?? 0);
                $price = round(((float) ($group->price_per_month ?? $groupModel->price_per_month ?? 0) / $nbSessions) * $restSessions, 2);

                $checkout = Checkout::create([
                    'price' => $price,
                    'discount' => $discount,
                    'month' => $group->current_month,
                    'teacher_percentage' => $group->percentage,
                    'nb_session' => $restSessions,
                    'school_id' => $groupModel->school_id ?? $user?->school_id,
                ]);
                $student->groups()->syncWithoutDetaching([$groupModel->id => [
                    'first_session' => $group->current_nb_session,
                    'first_month' => $group->current_month,
                    'status' => 'active',
                    'debt' => ($checkout->price - $checkout->discount),
                ]]);
                $amount = (-$checkout->price + $checkout->discount);
                if ($wallet) {
                    $wallet->balance += $amount;
                    $wallet->save();
                }

                if ($user) {
                    $user->transactions()->save(new Transaction([
                        "amount" => $amount,
                    ]));
                }
                $student->checkouts()->save($checkout);
                $groupModel->checkouts()->save($checkout);
            }

            return response()->json(200);
        });
    }

    public function student_group_remove(Request $request, $student_id, $group_id)
    {
        return DB::transaction(function () use ($request, $student_id, $group_id) {
            $student = Student::with('user.wallet')->findOrFail($student_id);
            $this->assertCanAccessStudent($request, $student);
            $group = Group::withoutGlobalScope('tenant')->findOrFail($group_id);

            $checkoutToRemove = Checkout::withoutGlobalScope('tenant')
                ->where('student_id', $student_id)
                ->where('group_id', $group->id)
                ->where('status', 'pending')
                ->where('paid_price', 0)
                ->first();

            if ($checkoutToRemove) {
                $amount = ($checkoutToRemove->price - $checkoutToRemove->discount);
                $user = $student->user;
                if ($user) {
                    $wallet = $user->wallet()->firstOrCreate([], ['balance' => 0]);
                    $wallet->balance += $amount;
                    $wallet->save();

                    $user->transactions()->save(new Transaction([
                        "amount" => $amount,
                    ]));
                }
                $checkoutToRemove->delete();
            }

            $existingGroup = $student->groups()->withoutGlobalScope('tenant')->where('group_id', $group_id)->first();
            $currentDebt = $existingGroup?->pivot?->debt ?? 0;

            $student->groups()->syncWithoutDetaching([$group->id => [
                'last_session' => $group->current_nb_session,
                'last_month' => $group->current_month,
                'status' => 'stopped',
                'debt' => $checkoutToRemove
                    ? max(0, (float) $currentDebt - max(0, (float) $checkoutToRemove->price - (float) $checkoutToRemove->discount))
                    : $currentDebt,
            ]]);

            return response()->json(200);
        });
    }

    public function activate(Request $request, string $student_id)
    {
        $authUser = auth('api')->user() ?? $request->user();
        if (! $authUser || ! in_array($authUser->role, ['admin', 'owner', 'employee'], true)) {
            abort(403, 'Forbidden');
        }

        return DB::transaction(function () use ($request, $student_id) {
            $student = Student::with('user')->findOrFail($student_id);
            $this->assertCanAccessStudent($request, $student);

            $user = $student->user;
            if (! $user) {
                abort(422, 'Student account user record is missing.');
            }

            if (! $user->email_verified_at) {
                $user->email_verified_at = now();
                $user->save();
            }

            $schoolId = $this->currentTenantSchoolId() ?? $user->school_id;
            if ($schoolId) {
                $user->schools()->syncWithoutDetaching([
                    $schoolId => ['role' => 'student'],
                ]);
            }

            return response()->json([
                'message' => 'Student account activated.',
                'student_id' => $student->id,
                'is_active' => true,
            ], 200);
        });
    }

    public function student_group($id)
    {
        $student = Student::findOrFail($id);
        $groups = $student->groups()->with(["teacher.user", "level"])->get();

        return response()->json($groups, 200);
    }

    public function student_tickets(Request $request, $id)
    {
        $search = $request->input('search', '');
        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['title', 'status', 'date', 'price', 'row', 'seat', 'location', 'discount', 'created_at', 'updated_at']
        );
        $student = Student::findOrFail($id);
        $groups = $student->tickets()->with(['dawarat.teacher.user', 'dawarat.level', 'student.user'])->when($search, function ($query) use ($search) {
            return $query->where(function ($subQuery) use ($search) {
                $subQuery->where('title', 'like', "%$search%")
                    ->orWhere('status', 'like', "%$search%");
            });
        })->orderBy($sortBy, $sortDirection)->get();
        return response()->json($groups, 200);
    }

    public function group_notin_student(Request $request, $id)
    {
        $student = Student::with('user')->findOrFail($id);
        $this->assertCanAccessStudent($request, $student);

        $tenantSchoolId = $this->currentTenantSchoolId();
        $studentSchoolId = ($tenantSchoolId && $student->user?->belongsToSchool((string) $tenantSchoolId))
            ? $tenantSchoolId
            : ($student->user?->school_id ?? $tenantSchoolId);
        $pivotLevelId = $studentSchoolId
            ? DB::table('school_user')
                ->where('school_id', $studentSchoolId)
                ->where('user_id', $student->user_id)
                ->value('level_id')
            : null;
        $effectiveLevelId = $pivotLevelId ?: $student->level_id;
        $level = $effectiveLevelId
            ? Level::withoutGlobalScope('tenant')->find($effectiveLevelId)
            : null;

        $enrolledIds = $student->groups()
            ->withoutGlobalScope('tenant')
            ->wherePivot('status', '!=', 'stopped')
            ->pluck('groups.id');

        $groups = Group::withoutGlobalScope('tenant')
            ->when($studentSchoolId, fn ($q) => $q->where('groups.school_id', $studentSchoolId))
            ->when($level, fn ($q) => $q->where('groups.level_id', $level->id))
            ->whereNotIn('groups.id', $enrolledIds)
            ->where('groups.type', '!=', 'dawarat')
            ->with([
                'level' => fn ($q) => $q->withoutGlobalScope('tenant'),
                'teacher.user',
                'students',
            ])
            ->get();

        foreach ($groups as $group) {
            $nbSessions = max(1, (int) ($group->nb_session ?? 1));
            $currentSession = max(1, (int) ($group->current_nb_session ?? 1));
            $restSessions = max(1, $nbSessions - $currentSession + 1);
            $group->setAttribute('rest_session', $restSessions);
            $group->setAttribute(
                'price',
                round(((float) ($group->price_per_month ?? 0) / $nbSessions) * $restSessions, 2)
            );
        }

        return response()->json($groups, 200);
    }

    public function student_checkouts(Request $request, $id)
    {
        $rawCheckouts = Checkout::query()
            ->with(['group.teacher.user'])
            ->when($id, function ($q) use ($id, $request) {
                $q->where('student_id', 'like', "%$id%")
                    ->where('group_id', 'like', "%$request->group_id%");
            })
            ->get();

        $studentIds = $rawCheckouts->pluck('student_id')->filter()->unique()->values();
        $groupIds = $rawCheckouts->pluck('group_id')->filter()->unique()->values();

        $groupStudents = ($studentIds->isNotEmpty() && $groupIds->isNotEmpty())
            ? DB::table('group_student')
                ->whereIn('student_id', $studentIds)
                ->whereIn('group_id', $groupIds)
                ->get()
                ->keyBy(fn ($row) => $row->student_id . '|' . $row->group_id)
            : collect();

        $checkouts = $rawCheckouts
            ->map(function ($checkout) use ($groupStudents) {
                $groupStudent = $groupStudents->get($checkout->student_id . '|' . $checkout->group_id);

                // Attach the fetched group_student data to the checkout object
                $checkout->group_student = $groupStudent;

                // Calculate the balance if group_student and group data are available
                if ($groupStudent && $checkout->group) {
                    $nbSessions = $groupStudent->nb_session ?? 0;
                    $pricePerMonth = $checkout->group->price_per_month ?? 0;
                    $discount = $checkout->discount ?? 0;
                    $totalSessions = $checkout->group->nb_session ?? 1;

                    // Calculate the balance using the provided formula
                    $balance = ($nbSessions * ($pricePerMonth - $discount)) / $totalSessions;
                    $checkout->balance = round($balance, 2);
                } else {
                    $checkout->balance = 0;
                }

                return $checkout;
            })
            ->sortBy('balance')
            ->values();

        return response()->json($checkouts, 200);
    }

    public function student_mark_sheets(Request $request, $id)
    {
        $student = Student::findOrFail($id);
        $mark_sheets = $student->mark_sheets()->with(['marks'])->where('level_id', 'like', '%' . $request->level_id . '%')->where('year', 'like', '%' . $request->year . '%')->where('season', 'like', '%' . $request->season . '%')->get();

        return response()->json($mark_sheets, 200);
    }
}
