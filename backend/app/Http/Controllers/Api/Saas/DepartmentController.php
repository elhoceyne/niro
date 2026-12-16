<?php

namespace App\Http\Controllers\Api\Saas;

use App\Http\Controllers\Controller;
use App\Http\Requests\Saas\StoreDepartmentRequest;
use App\Http\Requests\Saas\UpdateDepartmentRequest;
use App\Models\Department;
use App\Models\LandingPage;
use App\Models\School;
use App\Models\User;
use App\Services\StarterLandingTemplates;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class DepartmentController extends Controller
{
    public function publicShow(string $schoolSlug, string $departmentSlug): JsonResponse
    {
        $school = School::query()
            ->where('slug', $schoolSlug)
            ->where('status', 'active')
            ->firstOrFail();

        $department = $school->departments()
            ->where('slug', $departmentSlug)
            ->where('is_active', true)
            ->firstOrFail();

        $publishedQuery = $this->publishedLandingPagesQuery($department);
        $publishedCount = (clone $publishedQuery)->count();

        $homeQuery = clone $publishedQuery;
        if (Schema::hasColumn((new LandingPage())->getTable(), 'is_home')) {
            $homeQuery->orderByDesc('is_home');
        }
        $homePage = $homeQuery->first();

        $activeDepartmentsCount = $school->departments()
            ->where('is_active', true)
            ->count();

        $department->setRelation('school', $school);
        $department->setAttribute('landing_page', $homePage);
        $department->setAttribute('landing_pages_count', $publishedCount);
        $department->setAttribute('counts', [
            'landing_pages' => $publishedCount,
            'school_departments' => $activeDepartmentsCount,
        ]);

        return response()->json($department, 200);
    }

    public function index(Request $request, string $schoolId): JsonResponse
    {
        $school = School::findOrFail($schoolId);
        $this->authorizeSchoolAccess($request->user(), $school);

        $departments = $school->departments()
            ->orderBy('sort_order')
            ->orderBy('created_at')
            ->with(['landingPages' => function ($query) {
                $query->select('id', 'department_id', 'slug', 'status', 'is_home')
                    ->orderByDesc('is_home')
                    ->orderBy('created_at');
            }])
            ->withCount('landingPages')
            ->get();

        return response()->json($departments, 200);
    }

    public function store(StoreDepartmentRequest $request, string $schoolId): JsonResponse
    {
        $school = School::findOrFail($schoolId);
        $user = $request->user();
        $this->authorizeSchoolManagement($user, $school);

        if ($school->max_departments !== null && $school->departments()->count() >= (int) $school->max_departments) {
            return response()->json([
                'message' => 'Department limit reached for this school.',
                'max_departments' => (int) $school->max_departments,
            ], 422);
        }

        $validated = $request->validated();

        if (!empty($validated['slug'])) {
            $slugExists = $this->departmentSlugExists($school, $validated['slug']);
            if ($slugExists) {
                throw ValidationException::withMessages([
                    'slug' => ['The slug has already been taken for this school.'],
                ]);
            }
        }

        $seedLandingPage = array_key_exists('seed_landing_page', $validated) && $validated['seed_landing_page'] !== null
            ? (bool) $validated['seed_landing_page']
            : true;

        $department = DB::transaction(function () use ($school, $user, $validated, $seedLandingPage) {
            $slug = !empty($validated['slug'])
                ? $validated['slug']
                : $this->generateUniqueDepartmentSlug($school, $validated['name']);

            $type = $validated['type'] ?? 'custom';
            $sortOrder = array_key_exists('sort_order', $validated) && $validated['sort_order'] !== null
                ? (int) $validated['sort_order']
                : (($school->departments()->max('sort_order') ?? -1) + 1);

            $isDefault = (bool) ($validated['is_default'] ?? false);
            if ($isDefault) {
                $school->departments()->update(['is_default' => false]);
            }

            $department = Department::create([
                'school_id' => $school->id,
                'name' => $validated['name'],
                'slug' => $slug,
                'type' => $type,
                'description' => $validated['description'] ?? null,
                'icon' => $validated['icon'] ?? null,
                'accent_color' => $validated['accent_color'] ?? $school->primary_color,
                'annex_key' => $validated['annex_key'] ?? null,
                'location_type' => $validated['location_type'] ?? 'physical',
                'is_default' => $isDefault,
                'is_active' => array_key_exists('is_active', $validated) && $validated['is_active'] !== null
                    ? (bool) $validated['is_active']
                    : true,
                'sort_order' => $sortOrder,
                'settings' => $validated['settings'] ?? [],
            ]);

            if ($seedLandingPage) {
                $preset = $this->resolveStarterPreset([$type, 'custom', 'school']);
                $pageSlug = $this->generateUniqueLandingPageSlug(
                    $school,
                    $department->slug === 'home' ? 'department-home' : $department->slug
                );

                $this->createStarterLandingPage(
                    $school,
                    $department,
                    $preset,
                    $department->name,
                    $pageSlug,
                    $preset['key'] ?? $type,
                    $user->id
                );
            }

            return $department;
        });

        $department->load('landingPages')->loadCount('landingPages');

        return response()->json($department, 201);
    }

    public function show(Request $request, string $schoolId, string $departmentId): JsonResponse
    {
        $school = School::findOrFail($schoolId);
        $this->authorizeSchoolAccess($request->user(), $school);

        $department = $school->departments()
            ->with('landingPages')
            ->withCount('landingPages')
            ->findOrFail($departmentId);

        return response()->json($department, 200);
    }

    public function update(UpdateDepartmentRequest $request, string $schoolId, string $departmentId): JsonResponse
    {
        $school = School::findOrFail($schoolId);
        $this->authorizeSchoolManagement($request->user(), $school);

        $department = $school->departments()->findOrFail($departmentId);
        $validated = $request->validated();

        if (array_key_exists('slug', $validated)) {
            if ($validated['slug'] === null || $validated['slug'] === '') {
                unset($validated['slug']);
            } elseif ($this->departmentSlugExists($school, $validated['slug'], $department->id)) {
                throw ValidationException::withMessages([
                    'slug' => ['The slug has already been taken for this school.'],
                ]);
            }
        }

        foreach (['type', 'is_active', 'sort_order', 'location_type', 'is_default'] as $nonNullableField) {
            if (array_key_exists($nonNullableField, $validated) && $validated[$nonNullableField] === null) {
                unset($validated[$nonNullableField]);
            }
        }

        if (! empty($validated['is_default'])) {
            $school->departments()->where('id', '!=', $department->id)->update(['is_default' => false]);
        }

        $department->update($validated);
        $department->load(['landingPages' => function ($query) {
            $query->select('id', 'department_id', 'slug', 'status', 'is_home')
                ->orderByDesc('is_home')
                ->orderBy('created_at');
        }])->loadCount('landingPages');

        return response()->json($department, 200);
    }

    public function destroy(Request $request, string $schoolId, string $departmentId): JsonResponse
    {
        $school = School::findOrFail($schoolId);
        $this->authorizeSchoolManagement($request->user(), $school);

        $department = $school->departments()->findOrFail($departmentId);
        $wasDefault = (bool) $department->is_default;

        DB::transaction(function () use ($school, $department, $wasDefault): void {
            $department->delete();

            if ($wasDefault) {
                $fallback = $school->departments()
                    ->orderBy('sort_order')
                    ->orderBy('created_at')
                    ->first();

                if ($fallback) {
                    $fallback->update(['is_default' => true]);
                }
            }
        });

        return response()->json(['message' => 'Department deleted successfully.'], 200);
    }

    public function reorder(Request $request, string $schoolId): JsonResponse
    {
        $school = School::findOrFail($schoolId);
        $this->authorizeSchoolManagement($request->user(), $school);

        $validated = $request->validate([
            'order' => ['required', 'array', 'min:1'],
            'order.*' => ['required', 'uuid'],
        ]);

        $orderIds = array_values(array_unique($validated['order']));
        $matchingCount = $school->departments()->whereIn('id', $orderIds)->count();

        if ($matchingCount !== count($orderIds)) {
            return response()->json([
                'message' => 'One or more department IDs do not belong to this school.',
            ], 422);
        }

        DB::transaction(function () use ($school, $orderIds) {
            foreach ($orderIds as $index => $departmentId) {
                $school->departments()
                    ->where('id', $departmentId)
                    ->update(['sort_order' => $index]);
            }
        });

        $departments = $school->departments()
            ->orderBy('sort_order')
            ->orderBy('created_at')
            ->with(['landingPages' => function ($query) {
                $query->select('id', 'department_id', 'slug', 'status', 'is_home')
                    ->orderByDesc('is_home')
                    ->orderBy('created_at');
            }])
            ->withCount('landingPages')
            ->get();

        return response()->json($departments, 200);
    }

    private function authorizeSchoolAccess(User $user, School $school): void
    {
        if ($user->role === 'admin' || $school->owner_id === $user->id) {
            return;
        }

        $isMember = $school->members()->where('users.id', $user->id)->exists();
        if (!$isMember) {
            abort(403, 'You do not have access to this school.');
        }
    }

    private function authorizeSchoolManagement(User $user, School $school): void
    {
        if ($user->role === 'admin' || $school->owner_id === $user->id) {
            return;
        }

        $canManage = $school->members()
            ->where('users.id', $user->id)
            ->whereIn('school_user.role', ['owner', 'admin'])
            ->exists();

        if (!$canManage) {
            abort(403, 'You are not authorized to manage departments for this school.');
        }
    }

    private function departmentSlugExists(School $school, string $slug, ?string $ignoreDepartmentId = null): bool
    {
        $usesSoftDeletes = in_array(SoftDeletes::class, class_uses_recursive(Department::class), true);
        $query = $usesSoftDeletes ? Department::withTrashed() : Department::query();

        return $query
            ->where('school_id', $school->id)
            ->where('slug', $slug)
            ->when($ignoreDepartmentId, fn ($q) => $q->where('id', '!=', $ignoreDepartmentId))
            ->exists();
    }

    private function generateUniqueDepartmentSlug(School $school, string $source): string
    {
        $base = Str::slug($source);
        if ($base === '') {
            $base = 'department-' . Str::lower(Str::random(6));
        }
        $base = Str::limit($base, 100, '');

        $candidate = $base;
        $counter = 2;

        while ($this->departmentSlugExists($school, $candidate)) {
            $candidate = $base . '-' . $counter;
            $counter++;
        }

        return $candidate;
    }

    private function generateUniqueLandingPageSlug(School $school, string $source): string
    {
        $base = Str::slug($source);
        if ($base === '') {
            $base = 'page-' . Str::lower(Str::random(6));
        }
        $base = Str::limit($base, 100, '');

        $usesSoftDeletes = in_array(SoftDeletes::class, class_uses_recursive(LandingPage::class), true);
        $candidate = $base;
        $counter = 2;

        while (true) {
            $query = $usesSoftDeletes ? LandingPage::withTrashed() : LandingPage::query();
            if (!$query->where('school_id', $school->id)->where('slug', $candidate)->exists()) {
                return $candidate;
            }
            $candidate = $base . '-' . $counter;
            $counter++;
        }
    }

    private function resolveStarterPreset(array $keys): ?array
    {
        foreach ($keys as $key) {
            if (!$key) {
                continue;
            }
            $preset = StarterLandingTemplates::findPreset($key);
            if (is_array($preset) && !empty($preset)) {
                return $preset;
            }
        }

        $all = StarterLandingTemplates::allPresets();
        if (is_array($all) && !empty($all)) {
            $first = reset($all);
            if (is_array($first)) {
                return $first;
            }
        }

        return null;
    }

    private function createStarterLandingPage(
        School $school,
        Department $department,
        ?array $preset,
        string $title,
        string $slug,
        ?string $presetKey,
        ?string $userId = null
    ): LandingPage {
        $model = new LandingPage();
        $table = $model->getTable();
        $fillable = $model->getFillable();
        $allowedKeys = !empty($fillable) ? $fillable : Schema::getColumnListing($table);

        $schema = $preset['schema'] ?? $preset['sections'] ?? $preset['elements'] ?? $preset['content'] ?? [];
        $globalStyles = $preset['global_styles']
            ?? $preset['styles']
            ?? StarterLandingTemplates::globalStylesDefaults();

        $candidates = [
            'school_id' => $school->id,
            'department_id' => $department->id,
            'title' => $title ?: ($preset['title'] ?? 'Home'),
            'slug' => $slug,
            'status' => 'published',
            'is_published' => true,
            'is_home' => true,
            'preset_key' => $preset['key'] ?? $presetKey,
            'template_key' => $preset['key'] ?? $presetKey,
            'draft_schema' => $schema,
            'published_schema' => $schema,
            'sections' => $schema,
            'elements' => $schema,
            'content' => $schema,
            'global_styles' => $globalStyles,
            'seo' => $preset['seo'] ?? [
                'title' => $title,
                'description' => $department->description ?? $school->tagline ?? $school->description,
            ],
            'published_at' => now(),
            'created_by' => $userId,
            'updated_by' => $userId,
        ];

        return LandingPage::create(array_intersect_key($candidates, array_flip($allowedKeys)));
    }

    private function publishedLandingPagesQuery(Department $department)
    {
        $table = (new LandingPage())->getTable();
        $query = $department->landingPages();

        if (Schema::hasColumn($table, 'status')) {
            $query->where('status', 'published');
        } elseif (Schema::hasColumn($table, 'is_published')) {
            $query->where('is_published', true);
        }

        return $query;
    }
}
