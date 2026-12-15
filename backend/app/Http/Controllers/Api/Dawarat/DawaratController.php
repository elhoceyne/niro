<?php

namespace App\Http\Controllers\Api\Dawarat;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dawarat\DawaratSessionRequest;
use App\Http\Requests\Dawarat\StoreDawaratRequest;
use App\Http\Requests\Dawarat\UpdateDawaratRequest;
use App\Models\Checkout;
use App\Models\Group;
use App\Models\Level;
use App\Models\Session;
use App\Models\Teacher;
use App\Models\Amphi;
use App\Models\Transaction;
use App\Services\TenantContext;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB;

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
        $search = $request->query('search', "");
        $levelId = $request->query('level_id');
        $teacherId = $request->query('teacher_id');

        $schoolScopeId = app(TenantContext::class)->schoolId()
            ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);

        $teachersQuery = Teacher::with(['user', 'groups' => function ($query) use ($levelId, $search, $sortBy, $sortDirection, $schoolScopeId) {
            $query->when($schoolScopeId, fn ($q) => $q->where('groups.school_id', $schoolScopeId))
                ->when($levelId, function ($q) use ($levelId) {
                    $q->where('level_id', $levelId);
                })
                ->where('type', 'dawarat')
                ->whereRaw('LOWER(module) LIKE ?', ["%$search%"])
                ->orderBy($sortBy, $sortDirection)
                ->with(['level', 'photos', 'amphi', 'tickets']);
        }, 'user'])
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
            ->has('groups');

        if ($teacherId) {
            $teachersQuery->where('id', $teacherId);
        }

        // Paginate the results by teachers
        $teachers = $teachersQuery->paginate($perPage);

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
        $search = $request->query('search', "");
        $levelId = $request->query('level_id');
        $teacherId = $request->query('teacher_id');

        $groupsQuery = Group::with(['level', 'teacher.user', 'sessions.exceptions', 'photos', 'amphi.sections', 'tickets'])
            ->when(! $request->user() && ! app(TenantContext::class)->hasSchool(), fn ($q) => $q->whereRaw('1 = 0'))
            ->when($levelId, function ($q) use ($levelId) {
                $q->where('level_id', $levelId);
            })
            ->where('type', 'dawarat')
            ->whereRaw('LOWER(module) LIKE ?', ["%$search%"])
            ->orderBy($sortBy, $sortDirection);

        if ($teacherId) {
            $groupsQuery->where('teacher_id', $teacherId);
        }

        // Paginate the results by groups
        $groups = $groupsQuery->paginate($perPage);

        return response()->json($groups, 200);
    }

    public function show(Request $request, $id)
    {
        $relations = [
            'teacher.user',
            'level',
            'sessions.exceptions',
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
                'sessions',
            ])));
        }

        $group = Group::with($relations)->findOrFail($id);

        return response()->json($group, 200);
    }

    public function create(StoreDawaratRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($request, $validated) {
            $teacher = Teacher::findOrFail($validated['teacher_id']);
            $level = Level::findOrFail($validated['level_id']);
            $amphi = isset($validated['amphi_id']) ? Amphi::find($validated['amphi_id']) : null;
            $group = Group::create([
                'annex' => $validated['annex'],
                'module' => $validated['module'],
                'capacity' => $validated['capacity'],
                'price_per_month' => $validated['price_per_month'],
                'type' => 'dawarat',
                'nb_session' => $validated['nb_session'],
                'percentage' => $teacher->percentage,
                'name' => $validated['name'],
                'current_month' => date('n'),
                'current_nb_session' => 1,
            ]);
            $teacher->groups()->save($group);
            $level->groups()->save($group);
            if ($amphi) {
                $amphi->dawarat()->save($group);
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

            return response()->json($group, 200);
        });
    }

    public function delete($id)
    {
        $group = Group::findOrFail($id);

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

            // Update the group with the new data from the request
            $group->update([
                'annex' => $validated['annex'],
                'module' => $validated['module'],
                'price_per_month' => $validated['price_per_month'],
                'capacity' => $validated['capacity'],
                'nb_session' => $validated['nb_session'],
                'name' => $validated['name'],
                'percentage' => $validated['percentage'],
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

            return response()->json(['message' => 'Group updated successfully'], 200);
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
        $sessions = Session::with(['exceptions', 'group.level', 'group.teacher.user'])->whereRelation('group', 'type', 'dawarat')->get();

        return response()->json($sessions, 200);
    }

    public function dawarat_sessions($id)
    {
        $group = Group::with(["sessions.exceptions", "sessions.group.level", "sessions.group.teacher.user"])->findOrFail($id);
        $sessions = $group->sessions;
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

        return DB::transaction(function () use ($validated, $id) {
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

            return response()->json($session, 200);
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
}
