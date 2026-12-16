<?php

namespace App\Http\Controllers\Api\Dawarat;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dawarat\DawaratSessionRequest;
use App\Http\Requests\Dawarat\StoreDawaratRequest;
use App\Http\Requests\Dawarat\UpdateDawaratRequest;
use App\Models\Amphi;
use App\Models\Annex;
use App\Models\Checkout;
use App\Models\Group;
use App\Models\Level;
use App\Models\Session;
use App\Models\SessionTeacher;
use App\Models\Teacher;
use App\Models\Transaction;
use App\Services\TenantContext;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DawaratController extends Controller
{
    use ValidatesSorting;

    private const ALLOWED_GROUP_SORT_COLUMNS = [
        'id',
        'annex',
        'type',
        'module',
        'capacity',
        'percentage',
        'price_per_month',
        'nb_session',
        'name',
        'current_month',
        'current_nb_session',
        'created_at',
        'updated_at',
    ];

    public function index(Request $request)
    {
        $request->validate([
            'perPage' => ['nullable', 'integer', 'min:1'],
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'search' => ['nullable', 'string'],
            'level_id' => ['nullable'],
            'teacher_id' => ['nullable'],
        ]);

        $perPage = $request->query('perPage', 10);
        [$sortBy, $sortDirection] = $this->validatedSorting($request, self::ALLOWED_GROUP_SORT_COLUMNS);
        $search = strtolower(trim((string) $request->query('search', '')));
        $levelId = $request->query('level_id');
        $teacherId = $request->query('teacher_id');

        $schoolScopeId = app(TenantContext::class)->schoolId()
            ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);

        $applyDawaratFilters = function ($query) use ($levelId, $search, $schoolScopeId): void {
            $query->when($schoolScopeId, fn ($q) => $q->where('groups.school_id', $schoolScopeId))
                ->when($levelId, fn ($q) => $q->where('level_id', $levelId))
                ->where('type', 'dawarat')
                ->when($search !== '', function ($q) use ($search): void {
                    $q->where(function ($sub) use ($search): void {
                        $sub->whereRaw('LOWER(module) LIKE ?', ["%$search%"])
                            ->orWhereRaw('LOWER(name) LIKE ?', ["%$search%"]);
                    });
                });
        };

        $teachersQuery = Teacher::with(['user', 'groups' => function ($query) use ($applyDawaratFilters, $sortBy, $sortDirection): void {
            $applyDawaratFilters($query);
            $query->orderBy($sortBy, $sortDirection)
                ->with(['level', 'photos', 'amphi', 'tickets', 'sessions.sessionTeachers.teacher.user'])
                ->withCount(['tickets' => fn ($q) => $q->where('status', '!=', 'canceled')]);
        }])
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
            ->whereHas('groups', $applyDawaratFilters);

        if ($teacherId) {
            $teachersQuery->where('id', $teacherId);
        }

        // Paginate the results by teachers
        $teachers = $teachersQuery->paginate($perPage);
        $teachers->getCollection()->each(function (Teacher $teacher): void {
            $teacher->groups->each(fn (Group $group) => $this->attachRemainingPlaces($group));
        });

        return response()->json($teachers, 200);
    }

    public function all(Request $request)
    {
        $request->validate([
            'perPage' => ['nullable', 'integer', 'min:1'],
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'search' => ['nullable', 'string'],
            'level_id' => ['nullable'],
            'teacher_id' => ['nullable'],
        ]);

        $perPage = $request->query('perPage', 10);
        [$sortBy, $sortDirection] = $this->validatedSorting($request, self::ALLOWED_GROUP_SORT_COLUMNS);
        $search = strtolower(trim((string) $request->query('search', '')));
        $levelId = $request->query('level_id');
        $teacherId = $request->query('teacher_id');

        $groupsQuery = Group::with([
            'level',
            'teacher.user',
            'sessions.exceptions',
            'sessions.sessionTeachers.teacher.user',
            'photos',
            'amphi.sections',
            'tickets',
        ])
            ->withCount(['tickets' => fn ($q) => $q->where('status', '!=', 'canceled')])
            ->when(! $request->user() && ! app(TenantContext::class)->hasSchool(), fn ($q) => $q->whereRaw('1 = 0'))
            ->when($levelId, function ($q) use ($levelId) {
                $q->where('level_id', $levelId);
            })
            ->where('type', 'dawarat')
            ->when($search !== '', fn ($q) => $q->whereRaw('LOWER(module) LIKE ?', ["%$search%"]))
            ->orderBy($sortBy, $sortDirection);

        if ($teacherId) {
            $groupsQuery->where('teacher_id', $teacherId);
        }

        // Paginate the results by groups
        $groups = $groupsQuery->paginate($perPage);
        $groups->getCollection()->each(fn (Group $group) => $this->attachRemainingPlaces($group));

        return response()->json($groups, 200);
    }

    public function show(Request $request, $id)
    {
        $relations = [
            'teacher.user',
            'level',
            'sessions.exceptions',
            'sessions.sessionTeachers.teacher.user',
            'tickets',
            'photos',
            'amphi.sections',
            'tickets.student.user',
        ];

        if ($request->query('include') === 'workspace') {
            $relations = array_values(array_unique(array_merge($relations, [
                'amphi.sections',
                'teacher.user',
                'level',
                'photos',
                'tickets.student.user',
                'sessions.sessionTeachers.teacher.user',
            ])));
        }

        $group = Group::withoutGlobalScope('tenant')
            ->with($relations)
            ->withCount(['tickets' => fn ($q) => $q->where('status', '!=', 'canceled')])
            ->findOrFail($id);

        $this->attachRemainingPlaces($group);

        return response()->json($group, 200);
    }

    public function seating(string $id)
    {
        $group = Group::withoutGlobalScope('tenant')
            ->with([
                'amphi' => fn ($q) => $q->withoutGlobalScope('tenant'),
                'amphi.sections',
                'level' => fn ($q) => $q->withoutGlobalScope('tenant'),
                'teacher.user:id,firstname,lastname',
                'photos',
                'sessions.sessionTeachers.teacher.user:id,firstname,lastname',
            ])
            ->where('type', 'dawarat')
            ->withCount(['tickets' => fn ($q) => $q->where('status', '!=', 'canceled')])
            ->findOrFail($id);

        $this->attachRemainingPlaces($group);

        $bookedSeats = $group->tickets()
            ->withoutGlobalScope('tenant')
            ->where('status', '!=', 'canceled')
            ->get(['id', 'seat_key', 'seat_label', 'level_name', 'section_name', 'row', 'seat', 'status'])
            ->filter(fn ($t) => $t->seat_key !== null || ($t->row !== null && $t->seat !== null))
            ->values();

        return response()->json([
            'data' => [
                'dawarat' => $group,
                'amphi' => $group->amphi,
                'booked_seats' => $bookedSeats,
            ],
        ], 200);
    }

    public function create(StoreDawaratRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($request, $validated) {
            $schoolId = app(TenantContext::class)->schoolId()
                ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);
            $this->assertTeachersBelongToSchool([$validated['teacher_id']], $schoolId, 'teacher_id');

            $teacher = Teacher::findOrFail($validated['teacher_id']);
            $level = Level::findOrFail($validated['level_id']);
            $amphi = isset($validated['amphi_id']) ? Amphi::find($validated['amphi_id']) : null;
            $annex = trim((string) ($validated['annex'] ?? ''));
            if ($annex !== '') {
                Annex::updateOrCreate(['annex' => $annex], []);
            }
            $cutType = $validated['teacher_cut_type'] ?? 'percentage';
            $fixedCut = $cutType === 'fixed'
                ? (float) ($validated['teacher_fixed_cut'] ?? 0)
                : (isset($validated['teacher_fixed_cut']) ? (float) $validated['teacher_fixed_cut'] : null);

            $group = Group::create([
                'annex' => $annex,
                'module' => $validated['module'],
                'capacity' => $validated['capacity'],
                'price_per_month' => $validated['price_per_month'],
                'type' => 'dawarat',
                'nb_session' => $validated['nb_session'],
                'percentage' => $validated['percentage'] ?? $teacher->percentage ?? 0,
                'teacher_cut_type' => $cutType,
                'teacher_fixed_cut' => $fixedCut,
                'name' => $validated['name'],
                'current_month' => date('n'),
                'current_nb_session' => 1,
            ]);
            $teacher->groups()->save($group);
            $level->groups()->save($group);
            if ($amphi) {
                $amphi->dawarat()->save($group);
            }

            if (! empty($validated['session_teachers'])) {
                $this->syncGroupSessionTeachers($group, $validated['session_teachers']);
            }

            $images = $request->file('uploaded_images');
            if ($images) {
                foreach ($images as $image) {
                    $file_extension = $image->extension();

                    $bytes = random_bytes(ceil(64 / 2));
                    $hex = bin2hex($bytes);
                    $file_name = substr($hex, 0, 64);

                    $file_url = '/dawarat/' . $file_name . '.' . $file_extension;

                    Storage::put($file_url, file_get_contents($image));

                    $group->photos()->create(['url' => $file_url]);
                }
            }

            $group = $group->fresh(['teacher.user', 'level', 'photos', 'amphi.sections', 'sessions.sessionTeachers.teacher.user', 'tickets']);
            $group->setAttribute('tickets_count', 0);
            $this->attachRemainingPlaces($group);

            return response()->json($group, 200);
        });
    }

    public function delete($id)
    {
        $group = Group::findOrFail($id);

        if ($group->tickets()->exists()) {
            return response()->json([
                'message' => 'Cannot delete a workshop that has existing tickets.',
            ], 422);
        }

        return DB::transaction(function () use ($group) {
            $group->delete();

            return response()->json(200);
        });
    }

    public function update(UpdateDawaratRequest $request, $id)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($request, $validated, $id) {
            // Find the existing group by ID or fail if not found
            $group = Group::findOrFail($id);
            $schoolId = $group->school_id ?: app(TenantContext::class)->schoolId();
            $this->assertTeachersBelongToSchool([$validated['teacher_id']], $schoolId, 'teacher_id');

            $cutType = $validated['teacher_cut_type'] ?? $group->teacher_cut_type ?? 'percentage';
            $fixedCut = array_key_exists('teacher_fixed_cut', $validated)
                ? ($validated['teacher_fixed_cut'] !== null ? (float) $validated['teacher_fixed_cut'] : null)
                : $group->teacher_fixed_cut;

            $annex = trim((string) ($validated['annex'] ?? ''));
            if ($annex !== '') {
                Annex::updateOrCreate(['annex' => $annex], []);
            }

            // Update the group with the new data from the request
            $group->update([
                'annex' => $annex,
                'module' => $validated['module'],
                'price_per_month' => $validated['price_per_month'],
                'capacity' => $validated['capacity'],
                'nb_session' => $validated['nb_session'],
                'name' => $validated['name'],
                'percentage' => $validated['percentage'] ?? $group->percentage ?? 0,
                'teacher_cut_type' => $cutType,
                'teacher_fixed_cut' => $fixedCut,
            ]);

            // Update teacher relationship
            $teacher = Teacher::findOrFail($validated['teacher_id']);
            if ($group->teacher_id != $validated['teacher_id']) {
                $group->teacher()->associate($teacher);
            }

            // Update level relationship
            $level = Level::findOrFail($validated['level_id']);
            if ($group->level_id != $validated['level_id']) {
                $group->level()->associate($level);
            }

            if (array_key_exists('amphi_id', $validated)) {
                $amphi = $validated['amphi_id'] ? Amphi::find($validated['amphi_id']) : null;
                if ($amphi) {
                    $group->amphi()->associate($amphi);
                } else {
                    $group->amphi()->dissociate();
                }
            }

            if ($request->has('keep_photo_ids')) {
                $keepIds = $validated['keep_photo_ids'] ?? [];
                if (empty($keepIds)) {
                    $group->photos()->delete();
                } else {
                    $group->photos()->whereNotIn('id', $keepIds)->delete();
                }
            } else {
                $group->photos()->delete();
            }

            $images = $request->file('uploaded_images');
            if ($images) {
                foreach ($images as $image) {
                    $file_extension = $image->extension();

                    $bytes = random_bytes(ceil(64 / 2));
                    $hex = bin2hex($bytes);
                    $file_name = substr($hex, 0, 64);

                    $file_url = '/dawarat/' . $file_name . '.' . $file_extension;

                    Storage::put($file_url, file_get_contents($image));

                    $group->photos()->create(['url' => $file_url]);
                }
            }
            // Save the updated group
            $group->save();

            if (array_key_exists('session_teachers', $validated) && is_array($validated['session_teachers'])) {
                $this->syncGroupSessionTeachers($group, $validated['session_teachers']);
            }

            $fresh = Group::with(['teacher.user', 'level', 'photos', 'amphi.sections', 'sessions.sessionTeachers.teacher.user', 'tickets'])
                ->withCount(['tickets' => fn ($q) => $q->where('status', '!=', 'canceled')])
                ->findOrFail($group->id);
            $this->attachRemainingPlaces($fresh);

            return response()->json(array_merge(['message' => 'Group updated successfully'], $fresh->toArray()), 200);
        });
    }

    public function students($id)
    {
        $group = Group::with(['students.user'])->findOrFail($id);
        $students = $group->students;
        return response()->json($students, 200);
    }

    public function sessions()
    {
        $sessions = Session::with(['exceptions', 'group.level', 'group.teacher.user', 'sessionTeachers.teacher.user'])
            ->whereRelation('group', 'type', 'dawarat')
            ->get();

        return response()->json($sessions, 200);
    }

    public function dawarat_sessions($id)
    {
        $group = Group::with([
            'sessions.exceptions',
            'sessions.group.level',
            'sessions.group.teacher.user',
            'sessions.sessionTeachers.teacher.user',
        ])
            ->withCount(['tickets' => fn ($q) => $q->where('status', '!=', 'canceled')])
            ->findOrFail($id);

        $this->attachRemainingPlaces($group);

        $sessions = $group->sessions->each(function (Session $session) use ($group): void {
            if ($session->relationLoaded('group') && $session->group) {
                $session->group->setAttribute('tickets_count', $group->tickets_count);
                $session->group->setAttribute('remaining_places', $group->remaining_places);
            }
        });

        return response()->json($sessions, 200);
    }

    public function student_notin_group($id)
    {
        $group = Group::findOrFail($id);
        $level = $group->level;

        $students = $level
            ->students()
            ->with('user')
            ->whereNotIn('id', $group->students->modelKeys())
            ->get();

        return response()->json($students, 200);
    }

    public function sessions_create(DawaratSessionRequest $request, $id)
    {
        $validated = $request->validated();
        $sessionTeachersInput = $request->input('session_teachers');
        if ($sessionTeachersInput !== null) {
            $request->validate([
                'session_teachers' => ['array'],
                'session_teachers.*.teacher_id' => ['required', 'string', 'distinct', 'exists:teachers,id'],
                'session_teachers.*.cut_type' => ['required', 'string', 'in:percentage,fixed'],
                'session_teachers.*.cut_value' => ['required', 'numeric', 'min:0'],
                'session_teachers.*.notes' => ['nullable', 'string', 'max:500'],
            ]);
        }

        return DB::transaction(function () use ($validated, $id, $sessionTeachersInput) {
            $group = Group::findOrFail($id);

            // Parse the start and end times
            $starts_at = Carbon::parse($validated['starts_at']);
            $ends_at = Carbon::parse($validated['ends_at']);

            // Check for overlapping sessions
            $overlappingSessions = $group->sessions()
                ->where(function ($query) use ($starts_at, $ends_at) {
                    $query->where(function ($query) use ($starts_at) {
                        $query->where('starts_at', '<', $starts_at)
                            ->where('ends_at', '>', $starts_at);
                    })->orWhere(function ($query) use ($ends_at) {
                        $query->where('starts_at', '<', $ends_at)
                            ->where('ends_at', '>', $ends_at);
                    });
                })
                ->exists();

            if ($overlappingSessions) {
                return response()->json(['message' => 'The session times overlap with an existing session.'], 422);
            }

            // Create the new session
            $session = Session::create([
                "starts_at" => $starts_at,
                "ends_at" => $ends_at,
                "repeating" => $validated['repeating'],
            ]);
            $group->sessions()->save($session);

            if (is_array($sessionTeachersInput)) {
                $schoolId = $group->school_id ?: app(TenantContext::class)->schoolId();
                $rows = $this->validateSessionTeacherRows($sessionTeachersInput, $schoolId, 'session_teachers');
                $this->persistSessionTeachers($session, $schoolId, $rows);
            }

            $session->load('sessionTeachers.teacher.user');

            return response()->json($session, 200);
        });
    }

    public function sessionTeachers(string $sessionId)
    {
        [$session, $group] = $this->resolveDawaratSession($sessionId);
        $session->load('sessionTeachers.teacher.user');

        return response()->json([
            'session_id' => $session->id,
            'dawarat_id' => $group->id,
            'data' => $session->sessionTeachers,
            'teachers' => $session->sessionTeachers,
        ], 200);
    }

    public function syncSessionTeachers(Request $request, string $sessionId)
    {
        if ($request->has('session_teachers') && ! $request->has('teachers')) {
            $request->merge(['teachers' => $request->input('session_teachers')]);
        }

        $validated = $request->validate([
            'teachers' => ['present', 'array'],
            'teachers.*.teacher_id' => ['required', 'string', 'distinct', 'exists:teachers,id'],
            'teachers.*.cut_type' => ['required', 'string', 'in:percentage,fixed'],
            'teachers.*.cut_value' => ['required', 'numeric', 'min:0'],
            'teachers.*.notes' => ['nullable', 'string', 'max:500'],
        ]);

        [$session, $group] = $this->resolveDawaratSession($sessionId);
        $schoolId = $group->school_id ?: app(TenantContext::class)->schoolId();
        $rows = $this->validateSessionTeacherRows($validated['teachers'], $schoolId, 'teachers');

        return DB::transaction(function () use ($session, $group, $schoolId, $rows) {
            $this->persistSessionTeachers($session, $schoolId, $rows);
            $session->load('sessionTeachers.teacher.user');

            return response()->json([
                'session_id' => $session->id,
                'dawarat_id' => $group->id,
                'data' => $session->sessionTeachers,
                'teachers' => $session->sessionTeachers,
            ], 200);
        });
    }

    public function students_delete($id, $student_id)
    {
        return DB::transaction(function () use ($id, $student_id) {
            $group = Group::findOrFail($id);
            $student = $group->students()->where("student_id", $student_id)->firstOrFail();

            $student->groups()->updateExistingPivot($group->id, ['status' => 'stopped', 'last_session' => $group->current_nb_session, 'last_month' => $group->current_month]);
            $rest_session = $group->nb_session - $group->current_nb_session + 1;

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

            $existingDebt = $student->groups()->where('group_id', $id)->first()?->pivot?->debt ?? 0;
            $students[$student_id] = [
                'first_session' => $group->current_nb_session,
                'first_month' => $group->current_month,
                'debt' => $checkoutToRemove ?
                    $existingDebt + $checkoutToRemove->price - $checkoutToRemove->discount
                    : $existingDebt,
            ];

            $group->students()->syncWithoutDetaching($students);

            return response()->json(200);
        });
    }

    public function teachers(Request $request)
    {
        $request->validate([
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string', 'in:asc,desc'],
            'perPage' => ['nullable', 'integer', 'min:1'],
            'search' => ['nullable', 'string'],
            'gender' => ['nullable', 'string'],
        ]);

        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['id', 'firstname', 'lastname', 'email', 'gender', 'created_at', 'updated_at']
        );
        $perPage = $request->query('perPage', 10);
        $search = $request->query('search', '');
        $gender = $request->query('gender', '');

        $schoolScopeId = app(TenantContext::class)->schoolId()
            ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);

        $teachersQuery = Teacher::join('users', 'teachers.user_id', '=', 'users.id')
            ->select('teachers.*', "users.$sortBy as sorted_column")
            ->whereNull('users.deleted_at')
            ->when(! $request->user() && ! $schoolScopeId, fn ($q) => $q->whereRaw('1 = 0'))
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

        $teachersQuery->when($gender, function ($query) use ($gender) {
            return $query->where('gender', $gender);
        });

        $teachers = $teachersQuery->orderByRaw("LOWER(sorted_column) $sortDirection")
            ->with(['user'])
            ->paginate($perPage);

        return $teachers;
    }

    private function attachRemainingPlaces(Group $group): Group
    {
        $ticketsCount = $group->getAttribute('tickets_count');
        if ($ticketsCount === null) {
            if ($group->relationLoaded('tickets')) {
                $ticketsCount = $group->tickets->where('status', '!=', 'canceled')->count();
            } else {
                $ticketsCount = $group->tickets()->where('status', '!=', 'canceled')->count();
            }
            $group->setAttribute('tickets_count', (int) $ticketsCount);
        } else {
            $group->setAttribute('tickets_count', (int) $ticketsCount);
        }

        $group->setAttribute('remaining_places', max(0, (int) $group->capacity - (int) $group->getAttribute('tickets_count')));

        return $group;
    }

    /**
     * @return array{0: Session, 1: Group}
     */
    private function resolveDawaratSession(string $sessionId): array
    {
        $session = Session::with(['group' => fn ($q) => $q->withoutGlobalScope('tenant')])->findOrFail($sessionId);
        $group = $session->group;

        if (! $group || $group->type !== 'dawarat') {
            abort(404, 'Dawarat session not found.');
        }

        $tenant = app(TenantContext::class);
        if ($tenant->hasSchool() && (string) $group->school_id !== (string) $tenant->schoolId()) {
            abort(403, 'Unauthorized school context for this Dawarat session.');
        }

        return [$session, $group];
    }

    private function assertTeachersBelongToSchool(array $teacherIds, ?string $schoolId, string $errorKey = 'teachers'): void
    {
        $ids = collect($teacherIds)->filter()->unique()->values();
        if (! $schoolId || $ids->isEmpty()) {
            return;
        }

        $validIds = Teacher::query()
            ->whereIn('id', $ids)
            ->whereHas('user', function ($u) use ($schoolId): void {
                $u->where('users.school_id', $schoolId)
                    ->orWhereExists(function ($pivot) use ($schoolId): void {
                        $pivot->selectRaw('1')
                            ->from('school_user')
                            ->whereColumn('school_user.user_id', 'users.id')
                            ->where('school_user.school_id', $schoolId);
                    });
            })
            ->pluck('id')
            ->all();

        if ($ids->diff($validIds)->isNotEmpty()) {
            throw ValidationException::withMessages([
                $errorKey => ['One or more selected teachers do not belong to this school.'],
            ]);
        }
    }

    private function validateSessionTeacherRows(array $rows, ?string $schoolId, string $errorKey = 'teachers'): array
    {
        $teacherIds = [];
        foreach ($rows as $idx => $row) {
            $cutType = (string) ($row['cut_type'] ?? 'fixed');
            $cutValue = (float) ($row['cut_value'] ?? 0);
            if ($cutType === 'percentage' && $cutValue > 100) {
                throw ValidationException::withMessages([
                    "{$errorKey}.{$idx}.cut_value" => ['Percentage cut cannot exceed 100.'],
                ]);
            }
            $teacherIds[] = $row['teacher_id'] ?? null;
        }

        $this->assertTeachersBelongToSchool($teacherIds, $schoolId, $errorKey);

        return array_values(array_map(static fn (array $row): array => [
            'teacher_id' => (string) $row['teacher_id'],
            'cut_type' => (string) $row['cut_type'],
            'cut_value' => round((float) $row['cut_value'], 2),
            'notes' => isset($row['notes']) && $row['notes'] !== '' ? (string) $row['notes'] : null,
        ], $rows));
    }

    private function persistSessionTeachers(Session $session, ?string $schoolId, array $rows): void
    {
        SessionTeacher::withoutGlobalScope('tenant')
            ->where('schedule_session_id', $session->id)
            ->delete();

        foreach ($rows as $row) {
            SessionTeacher::create([
                'school_id' => $schoolId,
                'schedule_session_id' => $session->id,
                'teacher_id' => $row['teacher_id'],
                'cut_type' => $row['cut_type'],
                'cut_value' => $row['cut_value'],
                'notes' => $row['notes'],
            ]);
        }
    }

    private function syncGroupSessionTeachers(Group $group, array $rows): void
    {
        $schoolId = $group->school_id ?: app(TenantContext::class)->schoolId();
        $validatedRows = $this->validateSessionTeacherRows($rows, $schoolId, 'session_teachers');

        $groupedBySession = [];
        $unassigned = [];

        foreach ($rows as $idx => $rawRow) {
            $sid = $rawRow['schedule_session_id'] ?? null;
            if ($sid) {
                $groupedBySession[$sid][] = $validatedRows[$idx];
            } else {
                $unassigned[] = $validatedRows[$idx];
            }
        }

        $sessions = $group->sessions()->get()->keyBy('id');
        foreach ($groupedBySession as $sessionId => $sessionRows) {
            if ($sessions->has($sessionId)) {
                $this->persistSessionTeachers($sessions->get($sessionId), $schoolId, $sessionRows);
            }
        }

        if (! empty($unassigned) && $sessions->isNotEmpty()) {
            foreach ($sessions as $session) {
                $this->persistSessionTeachers($session, $schoolId, $unassigned);
            }
        }
    }
}
