<?php

namespace App\Http\Controllers\Api\Builder;

use App\Http\Controllers\Controller;
use App\Http\Requests\Builder\StoreLandingPageRequest;
use App\Http\Requests\Builder\UpdateLandingPageRequest;
use App\Models\Department;
use App\Models\Group;
use App\Models\LandingPage;
use App\Models\LandingPageTemplate;
use App\Models\Product;
use App\Models\School;
use App\Models\Teacher;
use App\Models\User;
use App\Services\StarterLandingTemplates;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use ReflectionMethod;

class LandingPageController extends Controller
{
    private const MAX_REVISIONS_PER_PAGE = 50;

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $schoolId = $request->query('school_id') ?? app(TenantContext::class)->schoolId();

        if ($schoolId) {
            $school = School::findOrFail($schoolId);
            $this->authorizeSchoolAccess($user, $school);
        }

        $query = LandingPage::query()
            ->with(['school:id,name,slug', 'department:id,name,slug,type']);

        if ($schoolId) {
            $query->where('school_id', $schoolId);
        } elseif ($user && $user->role !== 'admin') {
            $accessibleIds = School::query()
                ->where('owner_id', $user->id)
                ->orWhereHas('members', fn ($m) => $m->where('users.id', $user->id))
                ->pluck('id');
            $query->whereIn('school_id', $accessibleIds);
        }

        $departmentId = $request->query('department_id');
        if (in_array($departmentId, ['none', 'null'], true)) {
            $query->whereNull('department_id');
        } elseif ($departmentId !== null && $departmentId !== '') {
            $query->where('department_id', $departmentId);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('search')) {
            $search = (string) $request->query('search');
            $query->where(function ($subQuery) use ($search): void {
                $subQuery->where('title', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%");
            });
        }

        $pages = $query
            ->orderByDesc('is_home')
            ->orderByDesc('updated_at')
            ->get();

        return response()->json($pages);
    }

    public function store(StoreLandingPageRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $schoolId = $validated['school_id'];
        $school = School::findOrFail($schoolId);
        $this->authorizeSchoolManagement($request->user(), $school);
        $departmentId = $validated['department_id'] ?? null;

        [$draftSchema, $globalStyles] = $this->resolveInitialSeed($validated);
        $baseSlug = ! empty($validated['slug']) ? $validated['slug'] : $validated['title'];
        $slug = $this->uniqueSlug($schoolId, $departmentId, $baseSlug);

        $isHome = (bool) ($validated['is_home'] ?? false);
        $status = $validated['status'] ?? 'draft';
        $isPublished = $status === 'published';
        $userId = $request->user()?->id;

        $page = DB::transaction(function () use (
            $schoolId,
            $departmentId,
            $validated,
            $slug,
            $isHome,
            $status,
            $isPublished,
            $draftSchema,
            $globalStyles,
            $userId
        ): LandingPage {
            if ($isHome) {
                $this->unsetSiblingHomePages($schoolId, $departmentId);
            }

            $page = LandingPage::create([
                'school_id' => $schoolId,
                'department_id' => $departmentId,
                'title' => $validated['title'],
                'slug' => $slug,
                'is_home' => $isHome,
                'status' => $status,
                'published_at' => $isPublished ? now() : null,
                'draft_schema' => $draftSchema,
                'published_schema' => $isPublished ? $draftSchema : null,
                'global_styles' => $globalStyles,
                'seo' => $validated['seo'] ?? null,
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);

            $this->recordRevision(
                $page,
                $isPublished ? 'Published' : 'Initial draft',
                $userId
            );

            return $page;
        });

        return response()->json(
            $page->load([
                'school:id,name,slug',
                'department:id,name,slug,type',
                'revisions' => fn ($q) => $q->orderByDesc('created_at')->limit(20),
            ]),
            201
        );
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $page = LandingPage::with([
            'school:id,name,slug',
            'department:id,name,slug,type',
            'revisions' => fn ($q) => $q->orderByDesc('created_at')->limit(20),
        ])->findOrFail($id);

        if ($page->school_id) {
            $this->authorizeSchoolAccess($request->user(), School::findOrFail($page->school_id));
        }

        return response()->json($page);
    }

    public function update(UpdateLandingPageRequest $request, string $id): JsonResponse
    {
        $validated = $request->validated();
        $userId = $request->user()?->id;

        $existingPage = LandingPage::findOrFail($id);
        if ($existingPage->school_id) {
            $this->authorizeSchoolManagement($request->user(), School::findOrFail($existingPage->school_id));
        }

        $page = DB::transaction(function () use ($id, $validated, $userId): LandingPage {
            $page = LandingPage::findOrFail($id);
            $updates = ['updated_by' => $userId];

            if (array_key_exists('title', $validated)) {
                $updates['title'] = $validated['title'];
            }

            if (array_key_exists('slug', $validated)) {
                $updates['slug'] = $this->uniqueSlug(
                    $page->school_id,
                    $page->department_id,
                    $validated['slug'],
                    $page->id
                );
            }

            if (array_key_exists('is_home', $validated)) {
                $isHome = (bool) $validated['is_home'];
                if ($isHome) {
                    $this->unsetSiblingHomePages($page->school_id, $page->department_id, $page->id);
                }
                $updates['is_home'] = $isHome;
            }

            if (array_key_exists('draft_schema', $validated)) {
                $updates['draft_schema'] = $validated['draft_schema'] ?? $this->defaultEmptySchema();
            }

            if (array_key_exists('global_styles', $validated)) {
                $updates['global_styles'] = $validated['global_styles'];
            }

            if (array_key_exists('seo', $validated)) {
                $updates['seo'] = $validated['seo'];
            }

            $page->update($updates);

            if (! empty($validated['create_revision']) || ! empty($validated['revision_label'])) {
                $this->recordRevision(
                    $page,
                    $validated['revision_label'] ?? null,
                    $userId
                );
            }

            return $page;
        });

        return response()->json(
            $page->fresh([
                'school:id,name,slug',
                'department:id,name,slug,type',
                'revisions' => fn ($q) => $q->orderByDesc('created_at')->limit(20),
            ])
        );
    }

    public function publish(Request $request, string $id): JsonResponse
    {
        $userId = $request->user()?->id;
        $existingPage = LandingPage::findOrFail($id);
        if ($existingPage->school_id) {
            $this->authorizeSchoolManagement($request->user(), School::findOrFail($existingPage->school_id));
        }

        $page = DB::transaction(function () use ($id, $userId): LandingPage {
            $page = LandingPage::findOrFail($id);

            $page->update([
                'published_schema' => $page->draft_schema,
                'status' => 'published',
                'published_at' => now(),
                'updated_by' => $userId,
            ]);

            $this->recordRevision($page, 'Published', $userId);

            return $page;
        });

        return response()->json(
            $page->fresh([
                'school:id,name,slug',
                'department:id,name,slug,type',
                'revisions' => fn ($q) => $q->orderByDesc('created_at')->limit(20),
            ])
        );
    }

    public function unpublish(Request $request, string $id): JsonResponse
    {
        $page = LandingPage::findOrFail($id);
        if ($page->school_id) {
            $this->authorizeSchoolManagement($request->user(), School::findOrFail($page->school_id));
        }

        $page->update([
            'status' => 'draft',
            'updated_by' => $request->user()?->id,
        ]);

        return response()->json(
            $page->fresh([
                'school:id,name,slug',
                'department:id,name,slug,type',
            ])
        );
    }

    public function duplicate(Request $request, string $id): JsonResponse
    {
        $source = LandingPage::findOrFail($id);
        if ($source->school_id) {
            $this->authorizeSchoolManagement($request->user(), School::findOrFail($source->school_id));
        }
        $userId = $request->user()?->id;
        $newSlug = $this->uniqueSlug($source->school_id, $source->department_id, $source->slug . '-copy');

        $copy = DB::transaction(function () use ($source, $newSlug, $userId): LandingPage {
            $copy = LandingPage::create([
                'school_id' => $source->school_id,
                'department_id' => $source->department_id,
                'title' => Str::limit($source->title, 248, '') . ' (Copy)',
                'slug' => $newSlug,
                'is_home' => false,
                'status' => 'draft',
                'published_at' => null,
                'draft_schema' => $source->draft_schema,
                'published_schema' => null,
                'global_styles' => $source->global_styles,
                'seo' => $source->seo,
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);

            $this->recordRevision($copy, 'Initial draft', $userId);

            return $copy;
        });

        return response()->json(
            $copy->load(['school:id,name,slug', 'department:id,name,slug,type']),
            201
        );
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $page = LandingPage::findOrFail($id);
        if ($page->school_id) {
            $this->authorizeSchoolManagement($request->user(), School::findOrFail($page->school_id));
        }
        $page->delete();

        return response()->json(['message' => 'Landing page deleted successfully']);
    }

    public function revisions(Request $request, string $id): JsonResponse
    {
        $page = LandingPage::findOrFail($id);
        if ($page->school_id) {
            $this->authorizeSchoolAccess($request->user(), School::findOrFail($page->school_id));
        }

        $revisions = $page->revisions()
            ->with('creator:id,firstname,lastname,email')
            ->orderByDesc('created_at')
            ->get();

        return response()->json($revisions);
    }

    public function restoreRevision(Request $request, string $id, string $revisionId): JsonResponse
    {
        $userId = $request->user()?->id;
        $existingPage = LandingPage::findOrFail($id);
        if ($existingPage->school_id) {
            $this->authorizeSchoolManagement($request->user(), School::findOrFail($existingPage->school_id));
        }

        $page = DB::transaction(function () use ($id, $revisionId, $userId): LandingPage {
            $page = LandingPage::findOrFail($id);
            $revision = $page->revisions()->findOrFail($revisionId);

            $page->update([
                'draft_schema' => $revision->schema,
                'global_styles' => $revision->global_styles ?? $page->global_styles,
                'updated_by' => $userId,
            ]);

            $this->recordRevision($page, 'Restored revision', $userId);

            return $page;
        });

        return response()->json(
            $page->fresh([
                'school:id,name,slug',
                'department:id,name,slug,type',
                'revisions' => fn ($q) => $q->orderByDesc('created_at')->limit(20),
            ])
        );
    }

    public function publicSchoolPage(
        Request $request,
        string $schoolSlug,
        string $pageSlug
    ): JsonResponse {
        return $this->publicPage($request, $schoolSlug, null, $pageSlug);
    }

    public function publicPage(
        Request $request,
        string $schoolSlug,
        ?string $departmentSlug = null,
        ?string $pageSlug = null
    ): JsonResponse {
        $school = School::query()
            ->where('slug', $schoolSlug)
            ->where('status', 'active')
            ->firstOrFail();

        $departments = $school->departments()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->get();

        $department = null;
        if ($departmentSlug !== null && $departmentSlug !== '') {
            $department = $school->departments()
                ->where('slug', $departmentSlug)
                ->where('is_active', true)
                ->firstOrFail();
        }

        $pageQuery = LandingPage::query()
            ->where('school_id', $school->id)
            ->where('status', 'published')
            ->when(
                $department === null,
                fn ($q) => $q->whereNull('department_id'),
                fn ($q) => $q->where('department_id', $department->id)
            );

        if ($pageSlug !== null && $pageSlug !== '') {
            $page = (clone $pageQuery)->where('slug', $pageSlug)->firstOrFail();
        } else {
            $page = (clone $pageQuery)
                ->orderByDesc('is_home')
                ->orderByDesc('published_at')
                ->orderByDesc('updated_at')
                ->first();

            if ($page === null) {
                $page = $this->buildFallbackPage($school, $department);
            }
        }

        return response()->json([
            'school' => $school,
            'department' => $department,
            'departments' => $departments,
            'page' => $page,
            'live_data' => $this->fetchPublicLiveData($school, $department),
        ]);
    }

    /**
     * Resolve initial draft_schema and global_styles from template, preset, request payload, or default.
     *
     * @param  array<string, mixed>  $validated
     * @return array{0: array<string, mixed>, 1: array<string, mixed>}
     */
    private function resolveInitialSeed(array $validated): array
    {
        $defaultStyles = $this->defaultGlobalStyles();

        if (! empty($validated['template_id'])) {
            $template = LandingPageTemplate::findOrFail($validated['template_id']);

            return [
                $validated['draft_schema'] ?? $template->schema,
                $validated['global_styles'] ?? $template->global_styles ?? $defaultStyles,
            ];
        }

        if (! empty($validated['preset_key'])) {
            $rawKey = (string) $validated['preset_key'];
            $normalizedKey = Str::after($rawKey, 'preset:');
            $preset = $this->callStarterTemplates('findPreset', $normalizedKey)
                ?? ($normalizedKey !== $rawKey ? $this->callStarterTemplates('findPreset', $rawKey) : null);

            return [
                $validated['draft_schema'] ?? ($preset['schema'] ?? $this->defaultEmptySchema()),
                $validated['global_styles'] ?? ($preset['global_styles'] ?? $defaultStyles),
            ];
        }

        return [
            $validated['draft_schema'] ?? $this->defaultEmptySchema(),
            $validated['global_styles'] ?? $defaultStyles,
        ];
    }

    private function uniqueSlug(
        string $schoolId,
        ?string $departmentId,
        string $baseSlug,
        ?string $ignorePageId = null
    ): string {
        $normalized = Str::slug($baseSlug);
        if ($normalized === '') {
            $normalized = 'page';
        }
        $normalized = Str::limit($normalized, 100, '');

        $candidate = $normalized;
        $counter = 2;

        while ($this->slugExists($schoolId, $departmentId, $candidate, $ignorePageId)) {
            $candidate = $normalized . '-' . $counter;
            $counter++;
        }

        return $candidate;
    }

    private function slugExists(
        string $schoolId,
        ?string $departmentId,
        string $slug,
        ?string $ignorePageId = null
    ): bool {
        return LandingPage::query()
            ->where('school_id', $schoolId)
            ->when(
                $departmentId === null,
                fn ($q) => $q->whereNull('department_id'),
                fn ($q) => $q->where('department_id', $departmentId)
            )
            ->when($ignorePageId !== null, fn ($q) => $q->where('id', '!=', $ignorePageId))
            ->where('slug', $slug)
            ->exists();
    }

    private function unsetSiblingHomePages(
        string $schoolId,
        ?string $departmentId,
        ?string $exceptPageId = null
    ): void {
        LandingPage::query()
            ->where('school_id', $schoolId)
            ->when(
                $departmentId === null,
                fn ($q) => $q->whereNull('department_id'),
                fn ($q) => $q->where('department_id', $departmentId)
            )
            ->when($exceptPageId !== null, fn ($q) => $q->where('id', '!=', $exceptPageId))
            ->where('is_home', true)
            ->update(['is_home' => false]);
    }

    private function recordRevision(LandingPage $page, ?string $label = null, ?string $userId = null): void
    {
        $page->revisions()->create([
            'schema' => $page->draft_schema ?? $this->defaultEmptySchema(),
            'global_styles' => $page->global_styles,
            'label' => $label,
            'created_by' => $userId,
            'created_at' => now(),
        ]);

        $keepIds = $page->revisions()
            ->orderByDesc('created_at')
            ->limit(self::MAX_REVISIONS_PER_PAGE)
            ->pluck('id');

        if ($keepIds->isNotEmpty()) {
            $page->revisions()
                ->whereNotIn('id', $keepIds)
                ->delete();
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function buildFallbackPage(School $school, ?Department $department): array
    {
        $presets = $this->callStarterTemplates('allPresets');
        $selected = null;

        if ($department !== null && $department->type) {
            foreach ($presets as $preset) {
                if (($preset['category'] ?? null) === $department->type || ($preset['key'] ?? null) === $department->type) {
                    $selected = $preset;
                    break;
                }
            }
        }

        if ($selected === null && is_array($presets) && count($presets) > 0) {
            $selected = reset($presets);
        }

        $schema = $selected['schema'] ?? $this->defaultEmptySchema();
        $globalStyles = $selected['global_styles'] ?? $this->defaultGlobalStyles();

        return [
            'id' => null,
            'school_id' => $school->id,
            'department_id' => $department?->id,
            'title' => $department?->name ?? $school->name,
            'slug' => 'home',
            'is_home' => true,
            'status' => 'fallback',
            'published_at' => null,
            'draft_schema' => $schema,
            'published_schema' => $schema,
            'global_styles' => $globalStyles,
            'seo' => [
                'title' => $department ? "{$department->name} — {$school->name}" : $school->name,
                'description' => $department?->description ?? $school->description ?? $school->tagline,
            ],
        ];
    }

    /**
     * @return array<string, Collection<int, mixed>>
     */
    private function fetchPublicLiveData(School $school, ?Department $department): array
    {
        $groups = $this->fetchScopedCollection(
            Group::withoutTenantScope()
                ->where('school_id', $school->id)
                ->where(function ($q): void {
                    $q->whereNull('type')->orWhere('type', '!=', 'dawarat');
                })
                ->with(['level', 'teacher.user:id,firstname,lastname']),
            $department
        );

        $dawarat = $this->fetchScopedCollection(
            Group::withoutTenantScope()
                ->where('school_id', $school->id)
                ->where('type', 'dawarat')
                ->with(['level', 'teacher.user:id,firstname,lastname', 'amphi', 'photos']),
            $department
        );

        $productPhotoRelation = method_exists(Product::class, 'photos') ? 'photos' : 'pictures';
        $products = $this->fetchScopedCollection(
            Product::withoutTenantScope()
                ->where('school_id', $school->id)
                ->with([$productPhotoRelation]),
            $department
        );

        if ($productPhotoRelation === 'pictures') {
            $products->each(function (Product $product): void {
                $product->setRelation('photos', $product->pictures);
            });
        }

        $teachers = $this->fetchScopedTeachers($school, $department);

        return [
            'groups' => $groups,
            'teachers' => $teachers,
            'dawarat' => $dawarat,
            'products' => $products,
        ];
    }

    /**
     * Fetch department-scoped records first, falling back to school-wide if department has none.
     *
     * @param  \Illuminate\Database\Eloquent\Builder<\Illuminate\Database\Eloquent\Model>  $baseQuery
     * @return Collection<int, mixed>
     */
    private function fetchScopedCollection($baseQuery, ?Department $department): Collection
    {
        if ($department !== null) {
            $deptItems = (clone $baseQuery)
                ->where('department_id', $department->id)
                ->limit(12)
                ->get();

            if ($deptItems->isNotEmpty()) {
                return $deptItems;
            }
        }

        return (clone $baseQuery)
            ->limit(12)
            ->get();
    }

    /**
     * @return Collection<int, User>
     */
    private function fetchScopedTeachers(School $school, ?Department $department): Collection
    {
        $teacherScope = function ($query): void {
            if (method_exists(Teacher::class, 'scopeWithoutTenantScope')) {
                $query->withoutTenantScope();
            }
        };

        $baseQuery = User::query();
        if (method_exists(User::class, 'scopeWithoutTenantScope')) {
            $baseQuery->withoutTenantScope();
        }

        $baseQuery
            ->where('role', 'teacher')
            ->with(['teacher' => $teacherScope])
            ->select(['id', 'firstname', 'lastname', 'role', 'school_id', 'department_id'])
            ->where(function ($q) use ($school): void {
                $q->where('school_id', $school->id)
                    ->orWhereExists(function ($sub) use ($school): void {
                        $sub->selectRaw('1')
                            ->from('school_user')
                            ->whereColumn('school_user.user_id', 'users.id')
                            ->where('school_user.school_id', $school->id);
                    });
            });

        if ($department !== null) {
            $deptTeachers = (clone $baseQuery)
                ->where(function ($q) use ($school, $department): void {
                    $q->where('department_id', $department->id)
                        ->orWhereExists(function ($sub) use ($school, $department): void {
                            $sub->selectRaw('1')
                                ->from('school_user')
                                ->whereColumn('school_user.user_id', 'users.id')
                                ->where('school_user.school_id', $school->id)
                                ->where('school_user.department_id', $department->id);
                        });
                })
                ->limit(12)
                ->get();

            if ($deptTeachers->isNotEmpty()) {
                return $deptTeachers;
            }
        }

        return $baseQuery->limit(12)->get();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function defaultEmptySchema(): array
    {
        return [
            [
                'id' => 'sec_' . Str::random(8),
                'type' => 'section',
                'settings' => [
                    'layout' => 'contained',
                ],
                'styles' => [
                    'backgroundColor' => '#ffffff',
                    'paddingTop' => '64px',
                    'paddingBottom' => '64px',
                ],
                'columns' => [
                    [
                        'id' => 'col_' . Str::random(8),
                        'type' => 'column',
                        'width' => 100,
                        'settings' => [],
                        'styles' => [],
                        'widgets' => [],
                    ],
                ],
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function defaultGlobalStyles(): array
    {
        $styles = $this->callStarterTemplates('globalStylesDefaults');

        return is_array($styles) ? $styles : [];
    }

    private function callStarterTemplates(string $method, mixed ...$args): mixed
    {
        if (! class_exists(StarterLandingTemplates::class) || ! method_exists(StarterLandingTemplates::class, $method)) {
            return null;
        }

        $reflection = new ReflectionMethod(StarterLandingTemplates::class, $method);

        if ($reflection->isStatic()) {
            return StarterLandingTemplates::$method(...$args);
        }

        return app(StarterLandingTemplates::class)->$method(...$args);
    }

    private function authorizeSchoolAccess(?User $user, School $school): void
    {
        if (! $user instanceof User) {
            abort(401, 'Unauthorized');
        }

        if ($user->role === 'admin' || $school->owner_id === $user->id) {
            return;
        }

        $isMember = $school->members()->where('users.id', $user->id)->exists()
            || $user->school_id === $school->id;

        if (! $isMember) {
            abort(403, 'You do not have access to this school.');
        }
    }

    private function authorizeSchoolManagement(?User $user, School $school): void
    {
        if (! $user instanceof User) {
            abort(401, 'Unauthorized');
        }

        if ($user->role === 'admin' || $school->owner_id === $user->id) {
            return;
        }

        $canManage = $school->members()
            ->where('users.id', $user->id)
            ->whereIn('school_user.role', ['owner', 'admin'])
            ->exists();

        if (! $canManage) {
            abort(403, 'You are not authorized to manage landing pages for this school.');
        }
    }
}
