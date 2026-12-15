<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\GuestOrderUserRequest;
use App\Http\Requests\Auth\StoreUserRequest;
use App\Http\Requests\Auth\UpdateUserRequest;
use App\Mail\WelcomeEmail;
use App\Models\Client;
use App\Models\Level;
use App\Models\School;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\Teacher;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class UserController extends Controller
{
    use ValidatesSorting;

    public function index(Request $request)
    {
        $request->validate([
            'role' => ['nullable', 'string'],
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'perPage' => ['nullable', 'integer', 'min:1'],
            'search' => ['nullable', 'string'],
            'gender' => ['nullable', 'string'],
        ]);

        $role = $request->query('role', '');
        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['created_at', 'updated_at', 'firstname', 'lastname', 'email', 'role', 'gender', 'birthdate', 'birthplace'],
            'created_at',
            'desc'
        );
        $perPage = (int) $request->query('perPage', 10);
        $search = $request->query('search', '');
        $gender = $request->query('gender', '');
        $currentUserId = $this->currentUserId($request);
        $authUser = auth('api')->user() ?? $request->user();
        $activeSchoolId = $this->resolveSchoolScopeId($request, $authUser);

        $usersQuery = User::query()
            ->when($currentUserId, fn ($query) => $query->where('id', '<>', $currentUserId))
            ->when($authUser && $authUser->role !== 'admin' && ! $activeSchoolId, fn ($query) => $query->whereRaw('1 = 0'))
            ->when($activeSchoolId, function ($query) use ($activeSchoolId) {
                $query->where(function ($sub) use ($activeSchoolId) {
                    $sub->where('school_id', $activeSchoolId)
                        ->orWhereHas('schools', fn ($s) => $s->where('schools.id', $activeSchoolId));
                });
            });

        $usersQuery->when($search, function ($query) use ($search) {
            return $query->where(function ($subQuery) use ($search) {
                $subQuery->where('firstname', 'like', "%$search%")
                    ->orWhere('lastname', 'like', "%$search%")
                    ->orWhere('email', 'like', "%$search%");
            });
        });

        $usersQuery->when($gender, function ($query) use ($gender) {
            return $query->where('gender', $gender);
        });
        $usersQuery->when($role, function ($query) use ($role) {
            return $query->where('role', $role);
        });

        return $usersQuery->with([
            'phone_numbers',
            'wallet' => fn ($q) => $activeSchoolId
                ? $q->where(fn ($w) => $w->where('school_id', $activeSchoolId)->orWhereNull('school_id'))
                    ->orderByRaw('CASE WHEN school_id IS NULL THEN 1 ELSE 0 END')
                : $q,
            'student.level',
            'student.fee_inscription' => fn ($q) => $activeSchoolId
                ? $q->where('fee_inscriptions.school_id', $activeSchoolId)
                : $q,
            'permissions' => fn ($q) => $this->scopePermissionsQuery($q, $activeSchoolId),
        ])->orderBy($sortBy, $sortDirection)->paginate($perPage);
    }

    public function show(Request $request, $id = null)
    {
        $isFull = $request->query('include') === 'full';
        $targetId = $id ?: $this->currentUserId($request);
        $authUser = auth('api')->user() ?? $request->user();
        $schoolScopeId = $this->resolveSchoolScopeId($request, $authUser);

        if (!$id && !$isFull) {
            $user = User::with(['activities', 'profile_picture'])->findOrFail($targetId);

            return response()->json($user, 200);
        }

        $user = User::findOrFail($targetId);
        if (
            $authUser instanceof User
            && $authUser->role !== 'admin'
            && (string) $user->id !== (string) $authUser->id
        ) {
            if (! $schoolScopeId || ! $user->belongsToSchool($schoolScopeId)) {
                abort(403, 'You do not have access to this user.');
            }
        }

        $relations = ['receipts.services', 'profile_picture', 'wallet'];

        if ($isFull) {
            $relations = array_merge($relations, [
                'transactions',
                'activities',
                'phone_numbers',
            ]);
            $relations['permissions'] = fn ($q) => $this->scopePermissionsQuery($q, $schoolScopeId);
        }

        if ($user->role === 'student') {
            $schoolScopeId = app(TenantContext::class)->schoolId()
                ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);
            $relations = array_merge($relations, [
                'student.groups' => fn ($q) => $schoolScopeId ? $q->where('groups.school_id', $schoolScopeId) : $q,
                'student.groups.teacher.user',
                'student.level',
                'student.checkouts' => fn ($q) => $schoolScopeId ? $q->where('checkouts.school_id', $schoolScopeId) : $q,
                'student.fee_inscription' => fn ($q) => $schoolScopeId ? $q->where('fee_inscriptions.school_id', $schoolScopeId) : $q,
                'student.supervisor.user',
                'student.user',
                'student.presences' => fn ($query) => $query->where('presences.status', 'ended'),
            ]);
            if ($isFull) {
                $relations = array_merge($relations, [
                    'student.tickets' => fn ($q) => $schoolScopeId ? $q->where('tickets.school_id', $schoolScopeId) : $q,
                    'student.checkouts.group.level',
                    'student.groups.level',
                ]);
            }
            $user->load($relations);

            if ($user->student) {
                $presencesByGroup = $user->student->presences->groupBy('group_id');
                foreach ($user->student->groups as $group) {
                    $group->setAttribute('presences', $presencesByGroup->get($group->id, collect())->values());
                }
            }
        } elseif ($user->role === 'teacher') {
            $schoolScopeId = app(TenantContext::class)->schoolId()
                ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);
            $relations = array_merge($relations, [
                'teacher.groups' => fn ($q) => $schoolScopeId ? $q->where('groups.school_id', $schoolScopeId) : $q,
                'teacher.groups.level',
                'teacher.groups.presences.students.user',
                'teacher.groups.students.user',
            ]);
            if ($isFull) {
                $relations = array_merge($relations, [
                    'teacher.user',
                    'teacher.groups.sessions',
                ]);
            }
            $user->load($relations);
        } elseif (in_array($user->role, ['supervisor', 'parent'], true)) {
            $relations = array_merge($relations, [
                'supervisor.students.user',
                'supervisor.students.groups.teacher.user',
                'supervisor.students.level',
                'supervisor.students.checkouts',
                'supervisor.students.fee_inscription',
                'supervisor.students.presences' => fn ($query) => $query->where('presences.status', 'ended'),
            ]);
            if ($isFull) {
                $relations = array_merge($relations, [
                    'supervisor.students.tickets',
                ]);
            }
            $user->load($relations);

            if ($user->supervisor) {
                foreach ($user->supervisor->students as $student) {
                    $presencesByGroup = $student->presences->groupBy('group_id');
                    foreach ($student->groups as $group) {
                        $group->setAttribute('presences', $presencesByGroup->get($group->id, collect())->values());
                    }
                }
            }
        } else {
            $user->load($relations);
        }

        return response()->json($user, 200);
    }

    public function users_list(Request $request)
    {
        $request->validate([
            'ids' => ['required', 'array'],
            'ids.*' => ['string'],
        ]);
        $users = User::whereIn('id', $request->ids)->get();

        return response()->json($users, 200);
    }

    public function store(StoreUserRequest $request)
    {
        $this->authorizeUserManagement($request);

        return $this->createAccountWithRole($request->validated(), true, 201);
    }

    public function verify_user(Request $request)
    {
        $user = User::findOrFail($this->currentUserId($request));

        return response()->json((bool) $user, 200);
    }

    public function create(GuestOrderUserRequest $request)
    {
        return $this->createAccountWithRole($request->validated(), false, 201);
    }

    public function update(UpdateUserRequest $request, $id = null)
    {
        $validated = $request->validated();
        $authUser = auth('api')->user() ?? $request->user();
        $targetId = $id ?: $this->currentUserId($request);
        $isSelfUpdate = $targetId && $authUser && (string) $targetId === (string) $authUser->id;

        if (! $isSelfUpdate) {
            $this->authorizeUserManagement($request);
        }

        return DB::transaction(function () use ($request, $validated, $authUser, $targetId, $isSelfUpdate) {
            $user = $targetId ? User::find($targetId) : null;
            if (!$user) {
                return response()->json(['message' => 'User not found'], 404);
            }

            $schoolScopeId = $this->resolveSchoolScopeId($request, $authUser);
            if (! $isSelfUpdate && $authUser instanceof User && $authUser->role !== 'admin') {
                if (! $schoolScopeId || ! $user->belongsToSchool($schoolScopeId)) {
                    abort(403, 'You are not authorized to manage users outside your school.');
                }
            }

            $user->update([
                'firstname' => $validated['firstname'],
                'lastname' => $validated['lastname'],
                'address' => $validated['address'],
                'birthplace' => $validated['birthplace'],
                'birthdate' => $validated['birthdate'],
                'gender' => $validated['gender'],
            ]);

            if (array_key_exists('phone_numbers', $validated)) {
                $user->phone_numbers()->delete();
                $user->phone_numbers()->createMany(
                    collect($validated['phone_numbers'] ?? [])
                        ->map(fn ($phone) => ['value' => $phone])
                        ->toArray()
                );
            }

            if (array_key_exists('permissions', $validated)) {
                $permSchoolId = $schoolScopeId ?? $user->school_id;
                if (! $this->canManagePermissions($authUser, $permSchoolId)) {
                    abort(403, 'You are not authorized to manage staff permissions.');
                }
                $this->syncUserPermissionsForSchool($user, $validated['permissions'] ?? [], $permSchoolId);
            }

            if ($user->role === 'teacher' && $user->teacher) {
                $teacherData = [];
                if (array_key_exists('modules', $validated)) {
                    $teacherData['modules'] = implode('|', $validated['modules'] ?? []);
                }
                if (array_key_exists('levels', $validated)) {
                    $teacherData['levels'] = implode('|', $validated['levels'] ?? []);
                }
                if (array_key_exists('percentage', $validated) && $validated['percentage'] !== null) {
                    $teacherData['percentage'] = $validated['percentage'];
                }
                if (!empty($teacherData)) {
                    $user->teacher()->update($teacherData);
                }
            } elseif ($user->role === 'student' && $user->student) {
                $student = $user->student;
                if (!empty($validated['level_id'])) {
                    $level = Level::findOrFail($validated['level_id']);
                    $level->students()->save($student);
                }

                return Student::with(['user', 'level'])->findOrFail($student->id);
            }

            return response()->json(['message' => 'User data updated successfully'], 200);
        });
    }

    public function delete(Request $request, $id)
    {
        $this->authorizeUserManagement($request);
        $authUser = auth('api')->user() ?? $request->user();
        $user = User::findOrFail($id);

        if ($authUser instanceof User && $authUser->role !== 'admin') {
            $schoolScopeId = $this->resolveSchoolScopeId($request, $authUser);
            if (! $schoolScopeId || ! $user->belongsToSchool($schoolScopeId) || $user->role === 'admin') {
                abort(403, 'You are not authorized to delete users outside your school.');
            }
        }

        $user->delete();

        return response()->json(['message' => 'User deleted successfully'], 200);
    }

    public function student(Request $request)
    {
        $user = User::findOrFail($this->currentUserId($request));
        $students = collect();

        if ($user->role === 'teacher' && $user->teacher) {
            $teacher = $user->teacher->load(['groups.students.user', 'groups.students.level']);
            $students = $teacher->groups->pluck('students')->flatten();
        } elseif (in_array($user->role, ['supervisor', 'parent'], true) && $user->supervisor) {
            $students = $user->supervisor->students->load(['user', 'level']);
        }

        return response()->json($students, 200);
    }

    public function students(Request $request)
    {
        return $this->student($request);
    }

    public function checkouts(Request $request)
    {
        $user = User::findOrFail($this->currentUserId($request));
        $checkouts = collect();

        if ($user->role === 'student' && $user->student) {
            $groupsById = $user->student->groups->keyBy('id');
            $checkouts = $user->student->checkouts->load(['group.level', 'group.teacher.user']);
            foreach ($checkouts as $checkout) {
                if ($checkout->group && $groupsById->has($checkout->group_id)) {
                    $checkout->group->setRelation('pivot', $groupsById->get($checkout->group_id)->pivot);
                }
            }
        }

        return response()->json($checkouts, 200);
    }

    public function exams(Request $request)
    {
        $user = User::findOrFail($this->currentUserId($request));
        $exams = collect();

        if ($user->role === 'student' && $user->student) {
            $exams = $user->student->exams->load(['teacher', 'questions.choices']);
        } elseif ($user->role === 'teacher' && $user->teacher) {
            $exams = $user->teacher->exams->load(['teacher', 'questions.choices']);
        }

        return response()->json($exams, 200);
    }

    public function groups(Request $request)
    {
        $user = User::findOrFail($this->currentUserId($request));
        $groups = collect();

        if ($user->role === 'student' && $user->student) {
            $groups = $user->student->groups->load(['level', 'teacher.user']);
        } elseif ($user->role === 'teacher' && $user->teacher) {
            $groups = $user->teacher->groups->load(['level', 'teacher.user']);
        }

        return response()->json($groups, 200);
    }

    public function receipts(Request $request)
    {
        $user = User::findOrFail($this->currentUserId($request));
        $receipts = $user->receipts->load(['services']);

        return response()->json($receipts, 200);
    }

    public function sessions(Request $request)
    {
        $user = User::findOrFail($this->currentUserId($request));
        $sessions = collect();

        if ($user->role === 'student' && $user->student) {
            $student = $user->student->load(['groups.sessions.exceptions', 'groups.sessions.group.teacher.user']);
            $sessions = $student->groups->pluck('sessions')->flatten();
        } elseif ($user->role === 'teacher' && $user->teacher) {
            $sessions = $user->teacher->sessions->load(['exceptions', 'group.teacher.user']);
        }

        return response()->json($sessions, 200);
    }

    private function createAccountWithRole(array $validated, bool $allowTeacherAndPermissions, int $statusCode)
    {
        return DB::transaction(function () use ($validated, $allowTeacherAndPermissions, $statusCode) {
            $authUser = auth('api')->user() ?? request()->user();
            $activeSchoolId = app(TenantContext::class)->schoolId() ?? $authUser?->school_id;
            $activeDepartmentId = app(TenantContext::class)->departmentId();
            $normalizedEmail = strtolower(trim((string) $validated['email']));

            $existingUser = User::whereRaw('LOWER(email) = ?', [$normalizedEmail])->first();
            $isNewUser = ! $existingUser;

            if ($existingUser) {
                $user = $existingUser;
                $pivotData = [
                    'department_id' => $activeDepartmentId,
                    'role' => $validated['role'],
                    'is_default' => false,
                ];
                if (! empty($validated['level_id'])) {
                    $pivotData['level_id'] = $validated['level_id'];
                }
                if (isset($validated['percentage'])) {
                    $pivotData['percentage'] = $validated['percentage'];
                }
                if ($activeSchoolId) {
                    $user->schools()->syncWithoutDetaching([
                        $activeSchoolId => $pivotData,
                    ]);
                }
                if ($allowTeacherAndPermissions && ! empty($validated['permissions']) && $activeSchoolId) {
                    $this->syncUserPermissionsForSchool($user, $validated['permissions'], $activeSchoolId);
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
                    'school_id' => $activeSchoolId,
                    'department_id' => $activeDepartmentId,
                    'password' => Hash::make($password),
                ]);

                if ($activeSchoolId) {
                    $user->schools()->syncWithoutDetaching([
                        $activeSchoolId => [
                            'department_id' => $activeDepartmentId,
                            'level_id' => $validated['level_id'] ?? null,
                            'role' => $validated['role'],
                            'percentage' => $validated['percentage'] ?? null,
                            'is_default' => true,
                        ],
                    ]);
                }

                $user->phone_numbers()->delete();
                $user->phone_numbers()->createMany(
                    collect($validated['phone_numbers'] ?? [])
                        ->map(fn ($phone) => ['value' => $phone])
                        ->toArray()
                );

                if ($allowTeacherAndPermissions && ! empty($validated['permissions'])) {
                    $this->syncUserPermissionsForSchool($user, $validated['permissions'], $activeSchoolId);
                }

                $content = Storage::get('default-profile-picture.jpeg');
                if ($content !== null) {
                    $file_name = substr(bin2hex(random_bytes(32)), 0, 64);
                    $file_url = '/avatars/' . $file_name . '.jpeg';
                    Storage::put($file_url, $content);
                    $user->profile_picture()->updateOrCreate([], ['url' => $file_url]);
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
            }

            if ($allowTeacherAndPermissions && $validated['role'] === 'teacher') {
                $teacher = $user->teacher;
                if (! $teacher) {
                    $teacher = new Teacher([
                        'modules' => implode('|', $validated['modules'] ?? []),
                        'levels' => implode('|', $validated['levels'] ?? []),
                        'percentage' => $validated['percentage'] ?? 0,
                    ]);
                    $user->teacher()->save($teacher);
                }
            } elseif ($validated['role'] === 'student') {
                $level = Level::findOrFail($validated['level_id']);
                $student = $user->student;
                if (! $student) {
                    $student = new Student();
                    $student->user_id = $user->id;
                    $student->level_id = $level->id;
                    $student->save();
                }

                return Student::with(['user', 'level'])->find($student->id);
            } elseif (in_array($validated['role'], ['supervisor', 'parent'], true)) {
                if (! $user->supervisor) {
                    $user->supervisor()->save(new Supervisor());
                }
            } elseif ($validated['role'] === 'client') {
                if (! $user->client) {
                    $user->client()->save(new Client());
                }
            }

            return response()->json($user->load(['profile_picture', 'phone_numbers']), $isNewUser ? $statusCode : 200);
        });
    }

    private function currentUserId(Request $request): ?string
    {
        return $request->user()?->id ?? ($request->user['id'] ?? null);
    }

    private function resolveSchoolScopeId(Request $request, ?User $authUser = null): ?string
    {
        $authUser ??= auth('api')->user() ?? $request->user();

        return app(TenantContext::class)->schoolId()
            ?? ($authUser && $authUser->role !== 'admin' ? $authUser->school_id : null);
    }

    private function scopePermissionsQuery($query, ?string $schoolScopeId)
    {
        if (! $schoolScopeId) {
            return $query;
        }

        return $query->where(function ($q) use ($schoolScopeId) {
            $q->where('permissions.school_id', $schoolScopeId)
                ->orWhere(function ($legacy) use ($schoolScopeId) {
                    $legacy->whereNull('permissions.school_id')
                        ->whereExists(function ($u) use ($schoolScopeId) {
                            $u->selectRaw('1')
                                ->from('users')
                                ->whereColumn('users.id', 'permissions.user_id')
                                ->where('users.school_id', $schoolScopeId);
                        });
                });
        });
    }

    private function syncUserPermissionsForSchool(User $user, array $permissions, ?string $schoolScopeId): void
    {
        $names = collect($permissions)
            ->map(fn ($name) => trim((string) $name))
            ->filter()
            ->unique()
            ->values();

        if ($schoolScopeId) {
            $user->permissions()
                ->where(function ($q) use ($schoolScopeId, $user) {
                    $q->where('school_id', $schoolScopeId);
                    if ((string) $user->school_id === (string) $schoolScopeId) {
                        $q->orWhereNull('school_id');
                    }
                })
                ->delete();
        } else {
            $user->permissions()->whereNull('school_id')->delete();
        }

        if ($names->isNotEmpty()) {
            $user->permissions()->createMany(
                $names->map(fn ($name) => [
                    'name' => $name,
                    'school_id' => $schoolScopeId,
                ])->all()
            );
        }
    }

    private function isSchoolOwnerOrAdmin(User $user, ?string $schoolId): bool
    {
        if (! $schoolId) {
            return false;
        }

        return School::query()
            ->whereKey($schoolId)
            ->where(function ($q) use ($user) {
                $q->where('owner_id', $user->id)
                    ->orWhereHas('members', function ($m) use ($user) {
                        $m->where('users.id', $user->id)
                            ->whereIn('school_user.role', ['owner', 'admin']);
                    });
            })
            ->exists();
    }

    private function canManagePermissions(?User $authUser, ?string $schoolId): bool
    {
        if (! $authUser instanceof User) {
            return false;
        }
        if ($authUser->role === 'admin') {
            return true;
        }
        if ($this->isSchoolOwnerOrAdmin($authUser, $schoolId)) {
            return true;
        }

        if ($authUser->role === 'employee' && $schoolId && $authUser->belongsToSchool($schoolId)) {
            return $this->scopePermissionsQuery(
                $authUser->permissions()->whereIn('name', ['users', 'user-management', 'edit-users', 'create-users']),
                $schoolId
            )->exists();
        }

        return false;
    }

    private function authorizeUserManagement(Request $request): void
    {
        $user = auth('api')->user() ?? $request->user();
        if (! $user instanceof User) {
            abort(401, 'Unauthorized');
        }

        if ($user->role === 'admin') {
            return;
        }

        $schoolId = $this->resolveSchoolScopeId($request, $user);
        if ($this->isSchoolOwnerOrAdmin($user, $schoolId)) {
            return;
        }

        $allowedPermNames = [
            'users',
            'user-management',
            'students',
            'teachers',
            'parents',
            'create-users',
            'edit-users',
            'delete-users',
            'create-students',
            'create-teachers',
            'create-parents',
            'delete-students',
            'delete-teachers',
            'delete-parents',
        ];

        if ($user->role === 'employee') {
            if ($schoolId && ! $user->belongsToSchool($schoolId)) {
                abort(403, 'You are not authorized to manage users outside your school.');
            }

            $permQuery = $user->permissions()->whereIn('name', $allowedPermNames);
            if ($schoolId) {
                $this->scopePermissionsQuery($permQuery, $schoolId);
            }

            if ($permQuery->exists()) {
                return;
            }
        }

        abort(403, 'You are not authorized to manage user accounts.');
    }
}
