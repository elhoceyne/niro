<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\School\GroupSessionRequest;
use App\Http\Requests\School\GroupStudentsRequest;
use App\Http\Requests\School\StoreGroupRequest;
use App\Http\Requests\School\UpdateGroupRequest;
use App\Models\Annex;
use App\Models\Checkout;
use App\Models\Department;
use App\Models\Group;
use App\Models\Level;
use App\Models\Room;
use App\Models\Session;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\Transaction;
use App\Services\ClassroomConflictService;
use App\Services\TenantContext;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class GroupController extends Controller
{
    use ValidatesSorting;

    private const ALLOWED_SORT_COLUMNS = [
        'name',
        'module',
        'type',
        'annex',
        'capacity',
        'price_per_month',
        'percentage',
        'teacher_cut_type',
        'teacher_fixed_cut',
        'nb_session',
        'current_month',
        'current_nb_session',
        'created_at',
        'updated_at',
    ];

    public function groups_per_day(Request $request)
    {
        $request->validate([
            'date' => ['required', 'date'],
            'perPage' => ['nullable', 'integer'],
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'search' => ['nullable', 'string'],
        ]);

        $perPage = $request->query('perPage', 10);
        [$sortBy, $sortDirection] = $this->validatedSorting($request, self::ALLOWED_SORT_COLUMNS);
        $search = $request->query('search', '');

        $date = Carbon::parse($request->date)->toDateString();

        // Get groups with sessions on the given date
        $groupsQuery = Group::whereHas('sessions', function ($query) use ($date) {
            $query->whereDate('starts_at', $date)
                ->orWhere(function ($q) use ($date) {
                    $q->where('repeating', 'daily')
                        ->orWhere(function ($q2) use ($date) {
                            $q2->where('repeating', 'weekly')
                                ->whereRaw('WEEKDAY(starts_at) = WEEKDAY(?)', [$date]);
                        })
                        ->orWhere(function ($q3) use ($date) {
                            $q3->where('repeating', 'monthly')
                                ->whereDay('starts_at', Carbon::parse($date)->day);
                        });
                });
        });

        // Filter by search term if provided
        if (!empty($search)) {
            $groupsQuery->where('name', 'like', '%' . $search . '%');
        }

        // Filter out sessions that have exceptions on the given date
        $groups = $groupsQuery->with(['sessions.exceptions'])->orderBy($sortBy, $sortDirection)->paginate($perPage);

        return response()->json($groups, 200);
    }

    public function all(Request $request)
    {
        $request->validate([
            'perPage' => ['nullable', 'integer'],
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'search' => ['nullable', 'string'],
            'level_id' => ['nullable'],
            'teacher_id' => ['nullable'],
        ]);

        $perPage = $request->query('perPage', 10);
        [$sortBy, $sortDirection] = $this->validatedSorting($request, self::ALLOWED_SORT_COLUMNS);
        $search = $request->query('search', "");
        $levelId = $request->query('level_id');
        $teacherId = $request->query('teacher_id');

        $groupsQuery = Group::with(['level', 'teacher.user', 'sessions.exceptions'])
            ->when(! $request->user() && ! app(TenantContext::class)->hasSchool(), fn ($q) => $q->whereRaw('1 = 0'))
            ->when($levelId, function ($q) use ($levelId) {
                $q->where('level_id', $levelId);
            })
            ->whereNot('type', 'dawarat')
            ->whereRaw('LOWER(module) LIKE ?', ["%$search%"])
            ->orderBy($sortBy, $sortDirection);

        if ($teacherId) {
            $groupsQuery->where('teacher_id', $teacherId);
        }

        $groups = $groupsQuery->paginate($perPage);

        return response()->json($groups, 200);
    }

    public function index(Request $request)
    {
        $request->validate([
            'perPage' => ['nullable', 'integer'],
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'search' => ['nullable', 'string'],
            'level_id' => ['nullable'],
            'teacher_id' => ['nullable'],
        ]);

        $perPage = $request->query('perPage', 10);
        [$sortBy, $sortDirection] = $this->validatedSorting($request, self::ALLOWED_SORT_COLUMNS);
        $search = $request->query('search', "");
        $levelId = $request->query('level_id');
        $teacherId = $request->query('teacher_id');

        $schoolScopeId = app(TenantContext::class)->schoolId()
            ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);

        $applyGroupFilters = function ($query) use ($levelId, $search, $schoolScopeId) {
            $query->when($schoolScopeId, fn ($q) => $q->where('groups.school_id', $schoolScopeId))
                ->when($levelId, function ($q) use ($levelId) {
                    $q->where('level_id', $levelId);
                })
                ->whereNot('type', 'dawarat')
                ->when(trim((string) $search) !== '', function ($q) use ($search) {
                    $like = '%' . mb_strtolower(trim((string) $search)) . '%';
                    $q->where(function ($sub) use ($like) {
                        $sub->whereRaw('LOWER(module) LIKE ?', [$like])
                            ->orWhereRaw('LOWER(name) LIKE ?', [$like]);
                    });
                });
        };

        $teachersQuery = Teacher::with(['groups' => function ($query) use ($applyGroupFilters, $sortBy, $sortDirection) {
            $applyGroupFilters($query);
            $query->orderBy($sortBy, $sortDirection)
                ->withCount('students')
                ->with(['level']);
        }, 'user.phone_numbers'])
            ->when(! $request->user() && ! $schoolScopeId, fn ($q) => $q->whereRaw('1 = 0'))
            ->when($schoolScopeId, function ($q) use ($schoolScopeId) {
                $q->whereHas('user', function ($u) use ($schoolScopeId) {
                    $u->where('users.school_id', $schoolScopeId)
                        ->orWhereExists(function ($pivot) use ($schoolScopeId) {
                            $pivot->selectRaw('1')
                                ->from('school_user')
                                ->whereColumn('school_user.user_id', 'users.id')
                                ->where('school_user.school_id', $schoolScopeId);
                        });
                });
            })
            ->whereHas('groups', $applyGroupFilters);

        if ($teacherId) {
            $teachersQuery->where('id', $teacherId);
        }

        $teachers = $teachersQuery->paginate($perPage);

        return response()->json($teachers, 200);
    }

    public function groupDetails($id)
    {
        $group = Group::withoutGlobalScope('tenant')
            ->with(['school:id,name,slug', 'teacher.user', 'level', 'sessions.exceptions', 'photos', 'amphi.sections'])
            ->findOrFail($id);

        return response()->json($group, 200);
    }

    public function show(Request $request, $id)
    {
        $includes = array_filter(array_map('trim', explode(',', (string) $request->query('include', ''))));

        $relations = in_array('workspace', $includes, true)
            ? ['students.user', 'students.level', 'sessions.exceptions', 'teacher.user', 'level', 'photos', 'amphi']
            : ['teacher.user', 'level', 'students.user', 'sessions.exceptions', 'students.level'];

        $group = Group::with($relations)->findOrFail($id);

        return response()->json($group, 200);
    }

    public function create(StoreGroupRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated) {
            $teacher = Teacher::findOrFail($validated['teacher_id']);
            $level = Level::findOrFail($validated['level_id']);
            $annex = $validated['annex'] ?? '';
            Annex::updateOrCreate(['annex' => $annex], []);
            $cutType = $validated['teacher_cut_type'] ?? 'percentage';
            $isFixed = $cutType === 'fixed';
            $group = Group::create([
                'annex' => $annex,
                'module' => $validated['module'],
                'capacity' => $validated['capacity'],
                'price_per_month' => $validated['price_per_month'],
                'type' => $validated['type'],
                'nb_session' => $validated['nb_session'],
                'percentage' => $isFixed ? 0 : (int) ($validated['percentage'] ?? 0),
                'teacher_cut_type' => $cutType,
                'teacher_fixed_cut' => $isFixed ? round((float) ($validated['teacher_fixed_cut'] ?? 0), 2) : null,
                'teacher_fixed_scope' => $validated['teacher_fixed_scope'] ?? 'per_month',
                'billing_interval' => $validated['billing_interval'] ?? 'monthly',
                'billing_interval_count' => (int) ($validated['billing_interval_count'] ?? 1),
                'name' => $validated['name'],
                'current_month' => date('n'),
                'current_nb_session' => 1,
                'teacher_id' => $teacher->id,
                'level_id' => $level->id,
            ]);
            $teacher->groups()->save($group);
            $level->groups()->save($group);

            return response()->json($group, 200);
        });
    }

    public function delete($id)
    {
        return DB::transaction(function () use ($id) {
            $group = Group::findOrFail($id);

            $hasPaidCheckouts = Checkout::withoutGlobalScope('tenant')
                ->where('group_id', $group->id)
                ->where('paid_price', '>', 0)
                ->exists();
            $hasPaidTickets = $group->tickets()->where('status', 'paid')->exists();

            if ($hasPaidCheckouts || $hasPaidTickets) {
                return response()->json([
                    'message' => 'Cannot delete group with paid checkouts or paid tickets.',
                ], 422);
            }

            Checkout::withoutGlobalScope('tenant')->where('group_id', $group->id)->delete();
            $group->tickets()->delete();
            $group->presences()->delete();
            $group->sessions()->delete();
            $group->students()->detach();
            $group->delete();

            return response()->json(200);
        });
    }

    public function update(UpdateGroupRequest $request, $id)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated, $id) {
            $group = Group::findOrFail($id);
            $teacher = Teacher::findOrFail($validated['teacher_id']);
            $level = Level::findOrFail($validated['level_id']);
            $annex = $validated['annex'] ?? '';
            Annex::updateOrCreate(['annex' => $annex], []);
            $cutType = $validated['teacher_cut_type'] ?? ($group->teacher_cut_type ?: 'percentage');
            $isFixed = $cutType === 'fixed';
            $group->update([
                'module' => $validated['module'],
                'annex' => $annex,
                'price_per_month' => $validated['price_per_month'],
                'type' => $validated['type'],
                'capacity' => $validated['capacity'],
                'nb_session' => $validated['nb_session'],
                'name' => $validated['name'],
                'percentage' => $isFixed ? 0 : (int) ($validated['percentage'] ?? 0),
                'teacher_cut_type' => $cutType,
                'teacher_fixed_cut' => $isFixed ? round((float) ($validated['teacher_fixed_cut'] ?? 0), 2) : null,
                'teacher_fixed_scope' => $validated['teacher_fixed_scope'] ?? ($group->teacher_fixed_scope ?: 'per_month'),
                'billing_interval' => $validated['billing_interval'] ?? ($group->billing_interval ?: 'monthly'),
                'billing_interval_count' => (int) ($validated['billing_interval_count'] ?? ($group->billing_interval_count ?: 1)),
                'teacher_id' => $teacher->id,
                'level_id' => $level->id,
            ]);

            return response()->json($group->fresh(['teacher.user', 'level']), 200);
        });
    }

    public function students_create(GroupStudentsRequest $request, $id)
    {
        $studentIds = $request->validated('students');

        return DB::transaction(function () use ($studentIds, $id) {
            $group = Group::with('students')->findOrFail($id);
            $studentsToRemove = collect($group->students()->pluck('student_id')->toArray())->diff($studentIds);

            $students = [];
            foreach ($studentIds as $studentId) {
                $student = Student::with('user.wallet')->findOrFail($studentId);
                $nbSessions = max(1, (int) ($group->nb_session ?? 1));
                $currentSession = max(1, (int) ($group->current_nb_session ?? 1));
                $rest_session = max(0, $nbSessions - $currentSession + 1);
                if (!$group->students->contains($studentId)) {
                    $checkout = Checkout::create([
                        'price' => round(((float) ($group->price_per_month ?? 0) / $nbSessions) * $rest_session, 2),
                        'month' => $group->current_month,
                        'teacher_percentage' => $group->percentage ?? 0,
                        'teacher_cut_type' => $group->teacher_cut_type ?: 'percentage',
                        'teacher_fixed_cut' => $group->teacher_cut_type === 'fixed' ? $group->teacher_fixed_cut : null,
                        'nb_session' => $rest_session,
                        'school_id' => $group->school_id,
                    ]);

                    $amount = -($checkout->price - $checkout->discount);
                    $user = $student->user;
                    if ($user) {
                        $wallet = $user->wallet()->firstOrCreate([], ['balance' => 0]);
                        $wallet->balance += $amount;
                        $wallet->save();

                        $user->transactions()->save(new Transaction([
                            "amount" => $amount,
                        ]));
                    }
                    $student->checkouts()->save($checkout);
                    $group->checkouts()->save($checkout);
                    $students[$studentId] = [
                        'first_session' => $group->current_nb_session,
                        'first_month' => $group->current_month,
                        'status' => 'active',
                        'debt' => ($checkout->price - $checkout->discount),
                    ];
                } else {
                    $students[$studentId] = [
                        'first_session' => $group->current_nb_session,
                        'first_month' => $group->current_month,
                        'status' => 'active',
                        'debt' => $student->groups()->where('group_id', $id)->first()?->pivot?->debt ?? 0,
                    ];
                }
            }

            foreach ($studentsToRemove as $studentIdToRemove) {
                $removedStudent = Student::with('user.wallet')->findOrFail($studentIdToRemove);
                $checkoutToRemove = Checkout::where('student_id', $studentIdToRemove)
                    ->where('group_id', $group->id)
                    ->where('status', 'pending')
                    ->first();

                if ($checkoutToRemove) {
                    $amount = $checkoutToRemove->price - $checkoutToRemove->discount;
                    $user = $removedStudent->user;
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

                $existingDebt = $removedStudent->groups()->where('group_id', $id)->first()?->pivot?->debt ?? 0;
                $students[$studentIdToRemove] = [
                    'last_session' => $group->current_nb_session,
                    'last_month' => $group->current_month,
                    'status' => 'stopped',
                    'debt' => $checkoutToRemove
                        ? max(0, $existingDebt - ($checkoutToRemove->price - $checkoutToRemove->discount))
                        : $existingDebt,
                ];
            }

            if ($students) {
                $group->students()->sync($students);
            }

            return response()->json(200);
        });
    }

    public function students_delete($id, $student_id)
    {
        return DB::transaction(function () use ($id, $student_id) {
            $group = Group::findOrFail($id);
            $student = $group->students()->where("student_id", $student_id)->firstOrFail();
            $existingDebt = $student->pivot?->debt ?? 0;

            $checkoutToRemove = Checkout::where('student_id', $student_id)
                ->where('group_id', $group->id)
                ->where('status', 'pending')
                ->where('paid_price', 0)
                ->first();

            if ($checkoutToRemove) {
                $amount = $checkoutToRemove->price - $checkoutToRemove->discount;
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

            $newDebt = $checkoutToRemove
                ? max(0, $existingDebt - ($checkoutToRemove->price - $checkoutToRemove->discount))
                : $existingDebt;

            $group->students()->updateExistingPivot($student_id, [
                'status' => 'stopped',
                'last_session' => $group->current_nb_session,
                'last_month' => $group->current_month,
                'debt' => $newDebt,
            ]);

            return response()->json(200);
        });
    }

    public function student_notin_group($id)
    {
        $group = Group::with(['level'])->findOrFail($id);
        $level = $group->level;

        if (!$level) {
            return response()->json([], 200);
        }

        $enrolledIds = $group->students()->pluck('students.id');

        $students = $level
            ->students()
            ->with('user')
            ->whereNotIn('id', $enrolledIds)
            ->get();

        return response()->json($students, 200);
    }

    public function students($id)
    {
        $group = Group::with(['students.user'])->findOrFail($id);
        $students = $group->students;
        return response()->json($students, 200);
    }

    public function sessions($id)
    {
        $group = Group::with(["sessions.exceptions", "sessions.group.level", "sessions.group.teacher.user"])->findOrFail($id);
        $sessions = $group->sessions;
        return response()->json($sessions, 200);
    }

    public function sessions_create(GroupSessionRequest $request, $id)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated, $id) {
            $group = Group::withoutGlobalScope('tenant')->findOrFail($id);
            $schoolId = $group->school_id ?? app(TenantContext::class)->schoolId();

            if (! empty($validated['room_department_id']) && $schoolId) {
                $roomDeptExists = Department::query()
                    ->where('id', $validated['room_department_id'])
                    ->where('school_id', $schoolId)
                    ->exists();
                if (! $roomDeptExists) {
                    return response()->json([
                        'message' => 'The selected room department does not belong to this school.',
                    ], 422);
                }
            }

            $starts_at = Carbon::parse($validated['starts_at']);
            $ends_at = Carbon::parse($validated['ends_at']);

            // Check for overlapping sessions within the same group
            $overlappingSessions = $group->sessions()
                ->where(function ($query) use ($starts_at, $ends_at) {
                    $query->where('starts_at', '<', $ends_at)
                        ->where('ends_at', '>', $starts_at);
                })
                ->exists();

            if ($overlappingSessions) {
                return response()->json(['message' => 'The session times overlap with an existing session in this group.'], 422);
            }

            // Cross-department classroom conflict detection within the same school
            if ($schoolId) {
                $conflict = app(ClassroomConflictService::class)->findConflict(
                    (string) $schoolId,
                    (string) $validated['classroom'],
                    $starts_at,
                    $ends_at,
                    (string) $validated['repeating']
                );
                if ($conflict) {
                    return response()->json([
                        'message' => 'Classroom is already booked at this time in another group or department.',
                        'conflict' => $conflict,
                    ], 409);
                }
            }

            Room::updateOrCreate(['name' => $validated['classroom']]);

            $session = Session::create([
                'classroom' => $validated['classroom'],
                'starts_at' => $starts_at,
                'ends_at' => $ends_at,
                'repeating' => $validated['repeating'],
                'session_category' => $validated['session_category'] ?? 'paid',
                'original_date' => ! empty($validated['original_date']) ? Carbon::parse($validated['original_date'])->toDateString() : null,
                'room_department_id' => $validated['room_department_id'] ?? $group->department_id,
                'notes' => $validated['notes'] ?? null,
            ]);
            $group->sessions()->save($session);

            return response()->json($session, 200);
        });
    }
}
