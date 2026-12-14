<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\School\StoreLevelRequest;
use App\Http\Requests\School\UpdateLevelRequest;
use App\Models\Amphi;
use App\Models\Group;
use App\Models\Level;
use App\Models\Teacher;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LevelController extends Controller
{
    use ValidatesSorting;

    public function index(Request $request)
    {
        $request->validate([
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'perPage' => ['nullable', 'integer'],
            'search' => ['nullable', 'string'],
        ]);
        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['education', 'specialty', 'year', 'created_at', 'updated_at']
        );
        $perPage = $request->query('perPage', 10);
        $search = $request->query('search', '');

        $levelsQuery = Level::when($search, function ($query) use ($search) {
            // Split the search string by the "|" character into an array of terms
            $searchTerms = explode('|', $search);

            // Iterate over each search term and apply the conditions
            return $query->where(function ($subQuery) use ($searchTerms) {
                foreach ($searchTerms as $term) {
                    $subQuery->orWhere('education', 'like', "%$term%")
                        ->orWhere('specialty', 'like', "%$term%")
                        ->orWhere('year', 'like', "%$term%");
                }
            });
        });

        $levels = $levelsQuery->orderBy($sortBy, $sortDirection)
            ->paginate($perPage);

        return $levels;
    }

    public function options(Request $request)
    {
        $allowed = ['levels', 'teachers', 'groups', 'amphitheaters'];
        $onlyParam = $request->query('only');

        $requested = $onlyParam
            ? array_values(array_intersect(
                array_map('trim', explode(',', (string) $onlyParam)),
                $allowed
            ))
            : $allowed;

        $result = [];

        if (in_array('levels', $requested, true)) {
            $result['levels'] = Level::select(['id', 'education', 'specialty', 'year'])
                ->orderBy('education')
                ->orderBy('year')
                ->get();
        }

        $schoolScopeId = app(TenantContext::class)->schoolId()
            ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);

        if (in_array('teachers', $requested, true)) {
            $result['teachers'] = Teacher::with(['user:id,firstname,lastname,email'])
                ->when($schoolScopeId, fn ($q) => $q->whereHas('user', fn ($u) => $u->where('school_id', $schoolScopeId)))
                ->select(['id', 'user_id', 'modules', 'levels', 'percentage'])
                ->get();
        }

        if (in_array('groups', $requested, true)) {
            $result['groups'] = Group::with([
                'teacher:id,user_id',
                'teacher.user:id,firstname,lastname',
                'level:id,education,specialty,year',
            ])
                ->select(['id', 'name', 'module', 'type', 'annex', 'capacity', 'price_per_month', 'nb_session', 'percentage', 'teacher_id', 'level_id'])
                ->whereNot('type', 'dawarat')
                ->get();
        }

        if (in_array('amphitheaters', $requested, true)) {
            $result['amphitheaters'] = Amphi::select(['id', 'name', 'location', 'capacity', 'nb_rows', 'nb_columns'])
                ->orderBy('name')
                ->get();
        }

        return response()->json($result, 200);
    }

    public function show($id)
    {
        $level = Level::with(['groups'])->findOrFail($id);

        return response()->json($level, 200);
    }

    public function create(StoreLevelRequest $request)
    {
        $this->authorizeLevelManagement($request);
        $validated = $request->validated();

        return DB::transaction(function () use ($validated) {
            $level = Level::create([
                'education' => $validated['education'],
                'specialty' => $validated['specialty'] ?? null,
                'year' => $validated['year'],
            ]);
            $level->save();

            return response()->json(200);
        });
    }

    public function delete(Request $request, $id)
    {
        $this->authorizeLevelManagement($request);

        return DB::transaction(function () use ($id) {
            $level = Level::findOrFail($id);

            $level->delete();

            return response()->json(200);
        });
    }

    public function update(UpdateLevelRequest $request, $id)
    {
        $this->authorizeLevelManagement($request);
        $validated = $request->validated();

        return DB::transaction(function () use ($validated, $id) {
            $level = Level::updateOrCreate(
                ['id' => $id],
                [
                    'education' => $validated['education'],
                    'specialty' => $validated['specialty'] ?? null,
                    'year' => $validated['year'],
                ]
            );

            $level->save();

            return response()->json(200);
        });
    }

    private function authorizeLevelManagement(Request $request): void
    {
        $user = auth('api')->user() ?? $request->user();
        if (! $user instanceof User) {
            abort(401, 'Unauthorized');
        }

        if ($user->role === 'admin') {
            return;
        }

        if (
            $user->role === 'employee'
            && $user->permissions()->whereIn('name', [
                'levels',
                'department-management',
                'create-levels',
                'edit-levels',
                'delete-levels',
            ])->exists()
        ) {
            return;
        }

        abort(403, 'You are not authorized to manage levels.');
    }
}
