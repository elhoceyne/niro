<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\School\RejectSessionRequest;
use App\Models\Session;
use App\Models\Teacher;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Http\Request;

class TeacherController extends Controller
{
    use ValidatesSorting;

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
            ['firstname', 'lastname', 'email', 'gender', 'address', 'birthplace', 'birthdate', 'created_at', 'updated_at']
        );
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
            ->select('teachers.*', "users.$sortBy as sorted_column")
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

        $teachers = $teachersQuery->orderByRaw("LOWER(sorted_column) $sortDirection")
            ->with(['user'])
            ->paginate($perPage);

        return $teachers;
    }

    public function show(Request $request, $id)
    {
        $month = $request->query('month', 1);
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
        return response()->json($teacher, 200);
    }

    public function reject_session(RejectSessionRequest $request, $id)
    {
        $explanation = $request->validated('explanation');
        $session = Session::findOrFail($id);
        $session->state = 'rejected';
    }

    public function approve_session($id)
    {
        $session = Session::findOrFail($id);
        $session->state = 'approved';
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
