<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\School\RejectSessionRequest;
use App\Models\Checkout;
use App\Models\Session;
use App\Models\Teacher;
use App\Models\User;
use App\Services\PayoutService;
use App\Services\TenantContext;
use Illuminate\Http\Request;

class TeacherController extends Controller
{
    use ValidatesSorting;

    public function __construct(
        protected PayoutService $payouts
    ) {
    }

    public function index(Request $request)
    {
        $request->validate([
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'perPage' => ['nullable', 'integer', 'min:1'],
            'search' => ['nullable', 'string'],
            'gender' => ['nullable', 'string'],
        ]);
        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['name', 'firstname', 'lastname', 'email', 'gender', 'address', 'birthplace', 'birthdate', 'created_at', 'updated_at']
        );
        $isNameSort = $sortBy === 'name';
        $selectSortColumn = $isNameSort ? 'firstname' : $sortBy;
        $perPage = $request->query('perPage', 10);
        $search = $request->query('search', '');
        $gender = $request->query('gender', '');

        $tenant = app(TenantContext::class);
        $schoolScopeId = $tenant->schoolId()
            ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);
        $departmentScopeId = ($tenant->departmentId() !== null && ($tenant->school()?->isDepartmentScoped('teachers') ?? true))
            ? $tenant->departmentId()
            : null;

        $teachersQuery = Teacher::join('users', 'teachers.user_id', '=', 'users.id')
            ->select('teachers.*', "users.$selectSortColumn as sorted_column")
            ->whereNull('users.deleted_at')
            ->when(! $request->user() && ! $schoolScopeId, fn ($q) => $q->whereRaw('1 = 0'))
            ->when($schoolScopeId, function ($q) use ($schoolScopeId, $departmentScopeId) {
                $q->where(function ($sub) use ($schoolScopeId, $departmentScopeId) {
                    $sub->where(function ($direct) use ($schoolScopeId, $departmentScopeId) {
                        $direct->where('users.school_id', $schoolScopeId);
                        if ($departmentScopeId) {
                            $direct->where(function ($d) use ($departmentScopeId) {
                                $d->where('users.department_id', $departmentScopeId)->orWhereNull('users.department_id');
                            });
                        }
                    })->orWhereExists(function ($pivot) use ($schoolScopeId, $departmentScopeId) {
                        $pivot->selectRaw('1')
                            ->from('school_user')
                            ->whereColumn('school_user.user_id', 'users.id')
                            ->where('school_user.school_id', $schoolScopeId);
                        if ($departmentScopeId) {
                            $pivot->where(function ($d) use ($departmentScopeId) {
                                $d->where('school_user.department_id', $departmentScopeId)->orWhereNull('school_user.department_id');
                            });
                        }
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

        $teachersQuery->when($gender, function ($query) use ($gender) {
            return $query->where('gender', $gender);
        });

        if ($isNameSort) {
            $teachersQuery->orderByRaw("LOWER(users.firstname) $sortDirection, LOWER(users.lastname) $sortDirection");
        } else {
            $teachersQuery->orderByRaw("LOWER(sorted_column) $sortDirection");
        }

        $teachers = $teachersQuery->with(['user'])
            ->paginate($perPage);

        return $teachers;
    }

    public function show(Request $request, $id)
    {
        $month = max(1, min(12, (int) $request->query('month', 1)));
        $teacher = Teacher::findOrFail($id);
        $schoolScopeId = app(TenantContext::class)->schoolId()
            ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);

        $teacher->load([
            'user',
            'groups' => fn ($query) => $schoolScopeId ? $query->where('groups.school_id', $schoolScopeId) : $query,
            'groups.level',
            'groups.presences' => fn ($query) => $query->where('presences.month', $month),
            'groups.students.checkouts' => fn ($query) => $query->where('checkouts.month', $month)
                ->when($schoolScopeId, fn ($c) => $c->where('checkouts.school_id', $schoolScopeId)),
            'groups.presences.students.user',
            'groups.students.user',
            'groups.students.presences' => fn ($query) => $query->where('presences.month', $month),
        ]);

        $resolvedSchoolId = $schoolScopeId ?: $teacher->user?->school_id;
        $groupIds = $teacher->groups->pluck('id')->all();

        $checkoutsByGroup = empty($groupIds)
            ? collect()
            : Checkout::withoutGlobalScope('tenant')
                ->whereIn('group_id', $groupIds)
                ->where('month', $month)
                ->when($resolvedSchoolId, fn ($q) => $q->where('school_id', $resolvedSchoolId))
                ->get()
                ->groupBy('group_id');

        $totalBilled = 0.0;
        $totalGrossCollected = 0.0;
        $totalExpectedShare = 0.0;
        $totalEarnedShare = 0.0;
        $groupBreakdowns = [];

        foreach ($teacher->groups as $group) {
            $groupCheckouts = $checkoutsByGroup->get($group->id, collect());
            $billedTotal = round((float) $groupCheckouts->sum(
                fn ($c) => max(0.0, (float) $c->price - (float) ($c->discount ?? 0))
            ), 2);
            $grossCollected = round((float) $groupCheckouts->sum(
                fn ($c) => (float) ($c->paid_price ?? 0)
            ), 2);
            $paidCheckoutsCount = $groupCheckouts->where('paid_price', '>', 0)->count();
            $sessionsCount = $group->presences->count();
            $cutType = $group->teacher_cut_type ?: 'percentage';

            if ($cutType === 'fixed') {
                $fixedCut = (float) ($group->teacher_fixed_cut ?? 0);
                $scope = $group->teacher_fixed_scope ?: 'per_month';
                if ($scope === 'per_session') {
                    $effectiveSessions = $sessionsCount > 0 ? $sessionsCount : ($paidCheckoutsCount > 0 ? 1 : 0);
                    $earnedShare = round($fixedCut * $effectiveSessions, 2);
                    $expectedShare = $earnedShare;
                } else {
                    $hasActivity = $paidCheckoutsCount > 0 || $sessionsCount > 0 || $groupCheckouts->isNotEmpty();
                    $earnedShare = $hasActivity ? round($fixedCut, 2) : 0.0;
                    $expectedShare = $earnedShare;
                }
            } else {
                $earnedShare = round((float) $groupCheckouts->sum(
                    fn ($c) => ((float) ($c->paid_price ?? 0)) * ((float) ($c->teacher_percentage ?? $group->percentage ?? 0)) / 100
                ), 2);
                $expectedShare = round((float) $groupCheckouts->sum(
                    fn ($c) => max(0.0, (float) $c->price - (float) ($c->discount ?? 0)) * ((float) ($c->teacher_percentage ?? $group->percentage ?? 0)) / 100
                ), 2);
            }

            $groupSummary = [
                'group_id' => $group->id,
                'group_name' => $group->name,
                'module' => $group->module,
                'teacher_cut_type' => $cutType,
                'teacher_fixed_cut' => $group->teacher_fixed_cut !== null ? (float) $group->teacher_fixed_cut : null,
                'teacher_fixed_scope' => $group->teacher_fixed_scope ?: 'per_month',
                'percentage' => (float) ($group->percentage ?? 0),
                'sessions_count' => $sessionsCount,
                'students_count' => $group->students->count(),
                'billed_total' => $billedTotal,
                'gross_collected' => $grossCollected,
                'expected_share' => $expectedShare,
                'earned_share' => $earnedShare,
            ];

            $group->setAttribute('salary_summary', $groupSummary);
            $groupBreakdowns[] = $groupSummary;

            $totalBilled += $billedTotal;
            $totalGrossCollected += $grossCollected;
            $totalExpectedShare += $expectedShare;
            $totalEarnedShare += $earnedShare;
        }

        $teacherName = trim(($teacher->user?->firstname ?? '') . ' ' . ($teacher->user?->lastname ?? '')) ?: 'Teacher';
        $emptyPayoutSummary = [
            'recipient_key' => 'teacher:' . $teacher->id,
            'recipient_type' => 'teacher',
            'recipient_teacher_id' => $teacher->id,
            'recipient_name' => $teacherName,
            'department_id' => $teacher->user?->department_id,
            'earned_total' => 0.0,
            'already_paid' => 0.0,
            'unpaid_balance' => 0.0,
            'gross_collected' => 0.0,
            'unpaid_items' => [],
        ];

        $monthPayoutSummary = $resolvedSchoolId
            ? ($this->payouts->previewGroupTeachers($resolvedSchoolId, $teacher->id, $month)[0] ?? $emptyPayoutSummary)
            : $emptyPayoutSummary;
        $overallPayoutSummary = $resolvedSchoolId
            ? ($this->payouts->previewGroupTeachers($resolvedSchoolId, $teacher->id, null)[0] ?? $emptyPayoutSummary)
            : $emptyPayoutSummary;

        $teacher->setAttribute('payout_summary', $monthPayoutSummary);
        $teacher->setAttribute('overall_payout_summary', $overallPayoutSummary);
        $teacher->setAttribute('salary_summary', [
            'month' => $month,
            'billed_total' => round($totalBilled, 2),
            'gross_collected' => round($totalGrossCollected, 2),
            'expected_share' => round($totalExpectedShare, 2),
            'earned_share' => round($totalEarnedShare, 2),
            'already_paid' => $monthPayoutSummary['already_paid'],
            'unpaid_balance' => $monthPayoutSummary['unpaid_balance'],
            'groups' => $groupBreakdowns,
        ]);

        return response()->json($teacher, 200);
    }

    public function reject_session(RejectSessionRequest $request, $id = null)
    {
        $explanation = $request->validated('explanation');
        $sessionId = $id
            ?? $request->input('session_id')
            ?? $request->input('id')
            ?? $request->query('session_id')
            ?? $request->query('id');

        if (! $sessionId) {
            return response()->json([
                'message' => 'The session id field is required.',
                'errors' => ['session_id' => ['The session id field is required.']],
            ], 422);
        }

        $session = Session::with('group')->findOrFail($sessionId);
        $schoolScopeId = app(TenantContext::class)->schoolId();
        if ($schoolScopeId && $session->group?->school_id && (string) $session->group->school_id !== (string) $schoolScopeId) {
            abort(403, 'You do not have access to this school session.');
        }

        $session->status = 'rejected';
        $session->notes = $explanation;
        $session->save();

        return response()->json($session, 200);
    }

    public function approve_session(Request $request, $id = null)
    {
        $sessionId = $id
            ?? $request->input('session_id')
            ?? $request->input('id')
            ?? $request->query('session_id')
            ?? $request->query('id');

        if (! $sessionId) {
            return response()->json([
                'message' => 'The session id field is required.',
                'errors' => ['session_id' => ['The session id field is required.']],
            ], 422);
        }

        $session = Session::with('group')->findOrFail($sessionId);
        $schoolScopeId = app(TenantContext::class)->schoolId();
        if ($schoolScopeId && $session->group?->school_id && (string) $session->group->school_id !== (string) $schoolScopeId) {
            abort(403, 'You do not have access to this school session.');
        }

        $session->status = 'approved';
        $session->save();

        return response()->json($session, 200);
    }

    public function all_details(Request $request)
    {
        $request->validate([
            'perPage' => ['nullable', 'integer', 'min:1'],
            'search' => ['nullable', 'string'],
            'gender' => ['nullable', 'string'],
        ]);
        $perPage = $request->query('perPage', 10);
        $search = $request->query('search', '');
        $gender = $request->query('gender', '');
        $levelId = $request->level_id;

        $tenant = app(TenantContext::class);
        $schoolScopeId = $tenant->schoolId()
            ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);
        $departmentScopeId = ($tenant->departmentId() !== null && ($tenant->school()?->isDepartmentScoped('teachers') ?? true))
            ? $tenant->departmentId()
            : null;

        $users = User::where('role', 'teacher')
            ->when(! $request->user() && ! $schoolScopeId, fn ($q) => $q->whereRaw('1 = 0'))
            ->when($schoolScopeId, function ($q) use ($schoolScopeId, $departmentScopeId) {
                $q->where(function ($sub) use ($schoolScopeId, $departmentScopeId) {
                    $sub->where(function ($direct) use ($schoolScopeId, $departmentScopeId) {
                        $direct->where('users.school_id', $schoolScopeId);
                        if ($departmentScopeId) {
                            $direct->where(function ($d) use ($departmentScopeId) {
                                $d->where('users.department_id', $departmentScopeId)->orWhereNull('users.department_id');
                            });
                        }
                    })->orWhereExists(function ($pivot) use ($schoolScopeId, $departmentScopeId) {
                        $pivot->selectRaw('1')
                            ->from('school_user')
                            ->whereColumn('school_user.user_id', 'users.id')
                            ->where('school_user.school_id', $schoolScopeId);
                        if ($departmentScopeId) {
                            $pivot->where(function ($d) use ($departmentScopeId) {
                                $d->where('school_user.department_id', $departmentScopeId)->orWhereNull('school_user.department_id');
                            });
                        }
                    });
                });
            })
            ->when($gender, function ($query) use ($gender) {
                return $query->where('gender', $gender);
            })
            ->when($search, function ($query) use ($search) {
                return $query->where(function ($subQuery) use ($search) {
                    $subQuery->where('firstname', 'like', '%' . $search . '%')
                        ->orWhere('lastname', 'like', '%' . $search . '%')
                        ->orWhere('email', 'like', '%' . $search . '%');
                });
            })
            ->with(['teacher.groups' => function ($query) use ($levelId, $schoolScopeId) {
                $query->when($schoolScopeId, fn ($q) => $q->where('groups.school_id', $schoolScopeId))
                    ->when($levelId, function ($q) use ($levelId) {
                        $q->where('level_id', 'like', "%$levelId%");
                    })->with(["sessions.exceptions", "level"]);
            }])
            ->paginate($perPage);
        return $users;
    }

    public function teacher_details(Request $request, $id)
    {
        $request->validate([
            'search' => ['nullable', 'string'],
            'gender' => ['nullable', 'string'],
        ]);
        $search = $request->query('search', '');
        $levelId = $request->level_id;

        $users = User::with(['teacher.groups' => function ($query) use ($levelId, $search) {
            $query->when($levelId, function ($q) use ($levelId, $search) {
                $q->where('level_id', 'like', "%$levelId%")
                    ->orWhere('name', 'like', '%' . $search . '%');
            })->with(["sessions.exceptions", "level"]);
        }])->findOrFail($id);
        return $users;
    }
}
