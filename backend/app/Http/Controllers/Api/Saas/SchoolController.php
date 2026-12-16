<?php

namespace App\Http\Controllers\Api\Saas;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\Saas\ManageSchoolMemberRequest;
use App\Http\Requests\Saas\StoreSchoolRequest;
use App\Http\Requests\Saas\UpdateSchoolRequest;
use App\Models\Department;
use App\Models\LandingPage;
use App\Models\Notification;
use App\Models\Permission;
use App\Models\PhoneNumber;
use App\Models\School;
use App\Models\User;
use App\Models\Wallet;
use App\Services\TransactionLedgerService;
use App\Services\StarterLandingTemplates;
use Database\Seeders\ProductionSeeder;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class SchoolController extends Controller
{
    use ValidatesSorting;

    private const ALLOWED_SORT_COLUMNS = [
        'name',
        'slug',
        'status',
        'plan',
        'created_at',
        'updated_at',
    ];

    public function publicIndex(Request $request): JsonResponse
    {
        $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'perPage' => ['nullable'],
        ]);

        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['name', 'created_at', 'updated_at'],
            'name',
            'asc'
        );

        $search = trim((string) $request->query('search', ''));
        $perPage = $request->query('perPage', 15);

        $query = School::query()
            ->where('status', 'active')
            ->with([
                'departments' => fn ($q) => $q
                    ->where('is_active', true)
                    ->orderBy('sort_order')
                    ->orderBy('created_at'),
            ])
            ->withCount([
                'departments' => fn ($q) => $q->where('is_active', true),
            ])
            ->when($search !== '', function ($q) use ($search) {
                $like = '%' . strtolower($search) . '%';
                $q->where(function ($sub) use ($like) {
                    $sub->whereRaw('LOWER(name) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(slug) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(COALESCE(tagline, "")) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(COALESCE(description, "")) LIKE ?', [$like]);
                });
            })
            ->orderBy($sortBy, $sortDirection);

        $schools = $perPage === 'all'
            ? $query->get()
            : $query->paginate(max(1, min(100, (int) $perPage)));

        return response()->json($schools, 200);
    }

    public function publicShow(string $slug): JsonResponse
    {
        $school = School::query()
            ->where('slug', $slug)
            ->whereIn('status', ['active', 'trial'])
            ->with([
                'departments' => fn ($q) => $q
                    ->where('is_active', true)
                    ->orderBy('sort_order')
                    ->orderBy('created_at'),
            ])
            ->withCount([
                'departments' => fn ($q) => $q->where('is_active', true),
                'members',
            ])
            ->firstOrFail();

        $publishedPagesQuery = $this->publishedLandingPagesQuery($school);
        $publishedPagesCount = (clone $publishedPagesQuery)->count();

        $homeQuery = $this->publishedLandingPagesQuery($school)->whereNull('department_id');
        if (Schema::hasColumn((new LandingPage())->getTable(), 'is_home')) {
            $homeQuery->orderByDesc('is_home');
        }
        $homePage = $homeQuery->first();

        $homePageSummary = null;
        if ($homePage) {
            $blocks = $homePage->sections ?? $homePage->elements ?? $homePage->content ?? [];
            $homePageSummary = [
                'id' => $homePage->id,
                'title' => $homePage->title,
                'slug' => $homePage->slug,
                'status' => $homePage->status ?? null,
                'is_home' => (bool) ($homePage->is_home ?? true),
                'preset_key' => $homePage->preset_key ?? $homePage->template_key ?? null,
                'seo' => $homePage->seo ?? null,
                'global_styles' => $homePage->global_styles ?? null,
                'sections_count' => is_array($blocks) ? count($blocks) : 0,
                'updated_at' => $homePage->updated_at,
            ];
        }

        $school->setAttribute('landing_page', $homePageSummary);
        $school->setAttribute('landing_pages_count', $publishedPagesCount);
        $school->setAttribute('counts', [
            'departments' => (int) ($school->departments_count ?? $school->departments->count()),
            'landing_pages' => $publishedPagesCount,
            'members' => (int) ($school->members_count ?? 0),
        ]);

        return response()->json($school, 200);
    }

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'string', 'in:pending,trial,active,suspended,rejected'],
            'plan' => ['nullable', 'string', 'in:starter,pro,elearn,enterprise'],
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'perPage' => ['nullable'],
        ]);

        $user = $request->user();
        [$sortBy, $sortDirection] = $this->validatedSorting($request, self::ALLOWED_SORT_COLUMNS);
        $search = trim((string) $request->query('search', ''));
        $status = $request->query('status');
        $plan = $request->query('plan');
        $perPage = $request->query('perPage', 15);

        $query = School::query()
            ->with([
                'owner:id,firstname,lastname,email',
                'departments' => fn ($q) => $q->orderBy('sort_order')->orderBy('created_at'),
            ])
            ->withCount(['departments', 'members'])
            ->when($user->role !== 'admin', function ($q) use ($user) {
                $assignedIds = \App\Models\NiroEmployeeSchool::query()
                    ->where('employee_user_id', $user->id)
                    ->pluck('school_id')
                    ->all();
                $q->where(function ($sub) use ($user, $assignedIds) {
                    $sub->where('owner_id', $user->id)
                        ->orWhereHas('members', fn ($m) => $m->where('users.id', $user->id));
                    if ($assignedIds !== []) {
                        $sub->orWhereIn('id', $assignedIds);
                    }
                });
            })
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($plan, fn ($q) => $q->where('plan', $plan))
            ->when($search !== '', function ($q) use ($search) {
                $like = '%' . strtolower($search) . '%';
                $q->where(function ($sub) use ($like) {
                    $sub->whereRaw('LOWER(name) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(slug) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(COALESCE(domain, "")) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(COALESCE(tagline, "")) LIKE ?', [$like]);
                });
            })
            ->orderBy($sortBy, $sortDirection);

        $schools = $perPage === 'all'
            ? $query->get()
            : $query->paginate(max(1, min(100, (int) $perPage)));

        return response()->json($schools, 200);
    }

    public function publicRegister(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'school_name' => ['required', 'string', 'min:2', 'max:255'],
            'owner_firstname' => ['required', 'string', 'min:2', 'max:100'],
            'owner_lastname' => ['required', 'string', 'min:2', 'max:100'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['required', 'string', 'min:7', 'max:32'],
            'password' => ['required', 'string', 'min:6', 'confirmed'],
            'plan' => ['required', 'string', 'in:starter,pro,elearn,enterprise'],
            'billing_cycle' => ['nullable', 'string', 'in:monthly,yearly'],
            'max_departments' => ['nullable', 'integer', 'min:1', 'max:200'],
            'max_students' => ['nullable', 'integer', 'min:10', 'max:100000'],
            'enterprise_preferences' => ['nullable', 'array'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $planDefaults = [
            'starter' => ['max_departments' => 1, 'max_students' => 150, 'elearn' => false],
            'pro' => ['max_departments' => 3, 'max_students' => 600, 'elearn' => false],
            'elearn' => ['max_departments' => 3, 'max_students' => 600, 'elearn' => true],
            'enterprise' => ['max_departments' => 10, 'max_students' => 2000, 'elearn' => true],
        ];
        $plan = (string) $validated['plan'];
        $billingCycle = (string) ($validated['billing_cycle'] ?? 'monthly');
        $defaults = $planDefaults[$plan] ?? $planDefaults['starter'];

        $maxDepartments = (int) ($validated['max_departments'] ?? $defaults['max_departments']);
        $maxStudents = (int) ($validated['max_students'] ?? $defaults['max_students']);
        $elearnEnabled = (bool) $defaults['elearn'];

        $result = DB::transaction(function () use ($validated, $plan, $billingCycle, $maxDepartments, $maxStudents, $elearnEnabled) {
            $owner = User::create([
                'firstname' => trim($validated['owner_firstname']),
                'lastname' => trim($validated['owner_lastname']),
                'email' => strtolower(trim($validated['email'])),
                'password' => Hash::make($validated['password']),
                'role' => 'employee',
                'gender' => 'male',
                'address' => '',
                'birthplace' => '',
                'birthdate' => '1990-01-01',
            ]);

            PhoneNumber::create([
                'user_id' => $owner->id,
                'value' => trim($validated['phone']),
            ]);

            $flags = School::DEFAULT_FEATURE_FLAGS;
            $flags['elearn'] = $elearnEnabled;

            $settings = [
                'module_scopes' => School::normalizeModuleScopes(null),
                'elearn_enabled' => $elearnEnabled,
                'feature_flags' => $flags,
                'registration_request' => [
                    'phone' => trim($validated['phone']),
                    'requested_plan' => $plan,
                    'billing_cycle' => $billingCycle,
                    'enterprise_preferences' => $validated['enterprise_preferences'] ?? null,
                    'notes' => $validated['notes'] ?? null,
                    'submitted_at' => now()->toIso8601String(),
                ],
            ];

            $school = School::create([
                'owner_id' => $owner->id,
                'name' => trim($validated['school_name']),
                'slug' => $this->generateUniqueSchoolSlug($validated['school_name']),
                'plan' => $plan,
                'billing_cycle' => $billingCycle,
                'status' => 'pending',
                'max_departments' => $maxDepartments,
                'max_students' => $maxStudents,
                'settings' => $settings,
            ]);

            $owner->school_id = $school->id;
            $owner->save();

            $school->members()->syncWithoutDetaching([
                $owner->id => [
                    'role' => 'owner',
                    'is_default' => true,
                ],
            ]);

            foreach (ProductionSeeder::ALL_PERMISSIONS as $perm) {
                Permission::query()->firstOrCreate([
                    'user_id' => $owner->id,
                    'school_id' => $school->id,
                    'name' => $perm,
                ]);
            }

            $this->seedSchoolDefaults($school, $owner->id);

            $superAdmins = User::query()->where('role', 'admin')->get();
            foreach ($superAdmins as $admin) {
                Notification::create([
                    'user_id' => $admin->id,
                    'type' => 'school_registration',
                    'title' => 'New School Registration',
                    'content' => "{$school->name} ({$plan} / {$billingCycle}) submitted by {$owner->firstname} {$owner->lastname} and is awaiting validation.",
                    'displayed' => false,
                ]);
            }

            return compact('school', 'owner');
        });

        /** @var School $school */
        $school = $result['school']->fresh()->load('owner:id,firstname,lastname,email');
        /** @var User $owner */
        $owner = $result['owner'];

        return response()->json([
            'message' => 'School registration submitted and awaiting Super Admin validation.',
            'school' => $school,
            'owner' => $owner->only(['id', 'firstname', 'lastname', 'email']),
        ], 201);
    }

    public function validateSchool(Request $request, string $id, TransactionLedgerService $ledger): JsonResponse
    {
        $actor = $request->user();
        if (! $actor || $actor->role !== 'admin') {
            abort(403, 'Only Super Admin can validate schools.');
        }

        $validated = $request->validate([
            'decision' => ['required', 'string', 'in:approve,trial,reject,suspend,reactivate'],
            'plan' => ['nullable', 'string', 'in:starter,pro,elearn,enterprise'],
            'billing_cycle' => ['nullable', 'string', 'in:monthly,yearly'],
            'max_departments' => ['nullable', 'integer', 'min:1', 'max:200'],
            'max_students' => ['nullable', 'integer', 'min:10', 'max:100000'],
            'feature_flags' => ['nullable', 'array'],
            'feature_flags.*' => ['boolean'],
            'record_payment' => ['nullable', 'boolean'],
            'amount' => ['nullable', 'numeric', 'gt:0'],
            'payment_method' => ['nullable', 'string', 'max:30'],
            'applied_discount_percent' => ['nullable', 'integer', 'min:0', 'max:90'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'rejection_reason' => ['nullable', 'string', 'max:1000'],
        ]);

        $school = School::with('owner')->findOrFail($id);
        $decision = (string) $validated['decision'];
        $statusMap = [
            'approve' => 'active',
            'reactivate' => 'active',
            'trial' => 'trial',
            'reject' => 'rejected',
            'suspend' => 'suspended',
        ];
        $targetStatus = $statusMap[$decision];

        $result = DB::transaction(function () use ($school, $actor, $validated, $decision, $targetStatus, $request, $ledger) {
            if (! empty($validated['plan'])) {
                $school->plan = $validated['plan'];
            }
            if (! empty($validated['billing_cycle'])) {
                $school->billing_cycle = $validated['billing_cycle'];
            }
            if (array_key_exists('max_departments', $validated) && $validated['max_departments'] !== null) {
                $school->max_departments = (int) $validated['max_departments'];
            }
            if (array_key_exists('max_students', $validated) && $validated['max_students'] !== null) {
                $school->max_students = (int) $validated['max_students'];
            }

            $settings = is_array($school->settings) ? $school->settings : [];
            if (is_array($validated['feature_flags'] ?? null)) {
                $flags = array_merge($school->featureFlags(), $validated['feature_flags']);
                $settings['feature_flags'] = array_map('boolval', $flags);
                $settings['elearn_enabled'] = (bool) $flags['elearn'];
            } elseif (! empty($validated['plan'])) {
                $isElearnPlan = in_array(strtolower((string) $validated['plan']), ['elearn', 'enterprise'], true);
                $flags = $school->featureFlags();
                $flags['elearn'] = $isElearnPlan ? true : ($flags['elearn'] ?? false);
                $settings['feature_flags'] = array_map('boolval', $flags);
                $settings['elearn_enabled'] = (bool) $flags['elearn'];
            }

            $reason = trim((string) ($validated['rejection_reason'] ?? $validated['notes'] ?? ''));
            $settings['validation'] = [
                'decision' => $decision,
                'status' => $targetStatus,
                'validated_by' => $actor->id,
                'validated_at' => now()->toIso8601String(),
                'reason' => $reason !== '' ? $reason : null,
            ];
            $school->settings = $settings;
            $school->status = $targetStatus;

            $tx = null;
            if (in_array($targetStatus, ['active', 'trial'], true)) {
                $cycle = $school->billing_cycle ?: 'monthly';
                $startsAt = now();
                $school->subscription_starts_at = $startsAt;
                $school->subscription_ends_at = $cycle === 'yearly'
                    ? $startsAt->copy()->addYear()
                    : $startsAt->copy()->addMonth();
                if (array_key_exists('applied_discount_percent', $validated) && $validated['applied_discount_percent'] !== null) {
                    $school->applied_discount_percent = (int) $validated['applied_discount_percent'];
                }
                if ($targetStatus === 'trial') {
                    $school->trial_ends_at = $startsAt->copy()->addDays(14);
                }

                if ($school->owner) {
                    if ($school->owner->email_verified_at === null) {
                        $school->owner->forceFill(['email_verified_at' => now()])->save();
                    }
                    foreach (ProductionSeeder::ALL_PERMISSIONS as $perm) {
                        Permission::query()->firstOrCreate([
                            'user_id' => $school->owner->id,
                            'school_id' => $school->id,
                            'name' => $perm,
                        ]);
                    }
                }

                if ($request->boolean('record_payment') && (float) ($validated['amount'] ?? 0) > 0) {
                    $amount = (float) $validated['amount'];
                    $platformWallet = Wallet::query()->firstOrCreate(
                        ['user_id' => $actor->id, 'school_id' => null],
                        ['balance' => 0, 'auto_checkout' => true]
                    );
                    $lockedPw = Wallet::query()->lockForUpdate()->findOrFail($platformWallet->id);
                    $lockedPw->balance = (int) $lockedPw->balance + (int) round($amount);
                    $lockedPw->save();

                    $tx = $ledger->record([
                        'school_id' => $school->id,
                        'department_id' => null,
                        'user_id' => $school->owner_id ?? $actor->id,
                        'actor_id' => $actor->id,
                        'direction' => 'in',
                        'type' => 'saas_subscription',
                        'payment_method' => $validated['payment_method'] ?? 'bank_transfer',
                        'amount' => $amount,
                        'reference_type' => 'school',
                        'reference_id' => $school->id,
                        'notes' => $reason !== '' ? $reason : ("Validated {$school->plan} ({$cycle}) subscription"),
                    ]);
                }
            }

            $school->save();

            if ($school->owner) {
                $notifTitle = match ($targetStatus) {
                    'active' => 'School Approved & Activated',
                    'trial' => 'School 14-Day Trial Activated',
                    'rejected' => 'School Registration Rejected',
                    'suspended' => 'School Account Suspended',
                    default => 'School Status Updated',
                };
                Notification::create([
                    'user_id' => $school->owner->id,
                    'type' => 'school_validation',
                    'title' => $notifTitle,
                    'content' => $reason !== ''
                        ? "{$school->name}: {$notifTitle}. Note: {$reason}"
                        : "{$school->name}: {$notifTitle}.",
                    'displayed' => false,
                ]);
            }

            return compact('school', 'tx');
        });

        /** @var School $updated */
        $updated = $result['school']->fresh()
            ->load([
                'owner:id,firstname,lastname,email',
                'departments' => fn ($q) => $q->orderBy('sort_order')->orderBy('created_at'),
            ])
            ->loadCount(['departments', 'members']);

        return response()->json([
            'message' => 'School validation status updated.',
            'school' => $updated,
            'transaction' => $result['tx'],
        ], 200);
    }

    public function store(StoreSchoolRequest $request): JsonResponse
    {
        $user = $request->user();
        if (! in_array($user->role, ['admin', 'employee'], true)) {
            abort(403, 'You are not authorized to create schools.');
        }

        $validated = $request->validated();

        $seedDefaults = array_key_exists('seed_defaults', $validated) && $validated['seed_defaults'] !== null
            ? (bool) $validated['seed_defaults']
            : true;

        $school = DB::transaction(function () use ($user, $validated, $seedDefaults) {
            $slug = !empty($validated['slug'])
                ? $validated['slug']
                : $this->generateUniqueSchoolSlug($validated['name']);

            $settings = is_array($validated['settings'] ?? null) ? $validated['settings'] : [];
            $scopeInput = $validated['module_scopes'] ?? ($settings['module_scopes'] ?? null);
            $settings['module_scopes'] = School::normalizeModuleScopes(is_array($scopeInput) ? $scopeInput : null);
            $plan = $validated['plan'] ?? 'starter';
            if (array_key_exists('elearn_enabled', $validated) && $validated['elearn_enabled'] !== null) {
                $settings['elearn_enabled'] = (bool) $validated['elearn_enabled'];
            } elseif (! array_key_exists('elearn_enabled', $settings)) {
                $settings['elearn_enabled'] = in_array(strtolower((string) $plan), ['elearn', 'enterprise'], true);
            }
            if (is_array($validated['feature_flags'] ?? null)) {
                $flags = array_merge(School::DEFAULT_FEATURE_FLAGS, $settings['feature_flags'] ?? [], $validated['feature_flags']);
                $flags['elearn'] = (bool) ($validated['feature_flags']['elearn'] ?? $settings['elearn_enabled']);
                $settings['feature_flags'] = array_map('boolval', $flags);
                $settings['elearn_enabled'] = (bool) $flags['elearn'];
            }

            $attributes = [
                'owner_id' => $user->id,
                'name' => $validated['name'],
                'slug' => $slug,
                'domain' => $validated['domain'] ?? null,
                'tagline' => $validated['tagline'] ?? null,
                'description' => $validated['description'] ?? null,
                'logo_url' => $validated['logo_url'] ?? null,
                'primary_color' => $validated['primary_color'] ?? '#2563eb',
                'secondary_color' => $validated['secondary_color'] ?? '#0f172a',
                'plan' => $validated['plan'] ?? 'starter',
                'status' => 'active',
                'max_departments' => $validated['max_departments'] ?? 10,
                'max_students' => $validated['max_students'] ?? 500,
                'settings' => $settings,
            ];

            $school = School::create($attributes);

            $school->members()->syncWithoutDetaching([
                $user->id => [
                    'role' => 'owner',
                    'is_default' => true,
                ],
            ]);

            if ($user->school_id === null) {
                $user->school_id = $school->id;
                $user->save();
            }

            if ($seedDefaults) {
                $this->seedSchoolDefaults($school, $user->id);
            }

            return $school;
        });

        $school->load([
            'departments' => fn ($q) => $q->orderBy('sort_order')->orderBy('created_at'),
            'landingPages',
        ]);
        $school->loadCount(['departments', 'members']);

        return response()->json($school, 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $school = School::query()
            ->with([
                'departments' => fn ($q) => $q->orderBy('sort_order')->orderBy('created_at'),
                'landingPages' => fn ($q) => $q->orderBy('created_at'),
                'members',
            ])
            ->withCount(['departments', 'members'])
            ->findOrFail($id);

        $this->authorizeSchoolAccess($request->user(), $school);

        return response()->json($school, 200);
    }

    public function update(UpdateSchoolRequest $request, string $id): JsonResponse
    {
        $school = School::findOrFail($id);
        $this->authorizeSchoolManagement($request->user(), $school);

        $validated = $request->validated();

        if (array_key_exists('slug', $validated) && ($validated['slug'] === null || $validated['slug'] === '')) {
            unset($validated['slug']);
        }

        foreach (['plan', 'status', 'max_departments', 'max_students'] as $nonNullableField) {
            if (array_key_exists($nonNullableField, $validated) && $validated[$nonNullableField] === null) {
                unset($validated[$nonNullableField]);
            }
        }

        if (
            array_key_exists('settings', $validated)
            || array_key_exists('module_scopes', $validated)
            || array_key_exists('elearn_enabled', $validated)
            || array_key_exists('feature_flags', $validated)
        ) {
            $existingSettings = is_array($school->settings) ? $school->settings : [];
            $incomingSettings = is_array($validated['settings'] ?? null) ? $validated['settings'] : [];
            $mergedSettings = array_merge($existingSettings, $incomingSettings);
            $scopeInput = $validated['module_scopes']
                ?? ($incomingSettings['module_scopes'] ?? ($existingSettings['module_scopes'] ?? null));
            $mergedSettings['module_scopes'] = School::normalizeModuleScopes(is_array($scopeInput) ? $scopeInput : null);
            if (array_key_exists('elearn_enabled', $validated) && $validated['elearn_enabled'] !== null) {
                $mergedSettings['elearn_enabled'] = (bool) $validated['elearn_enabled'];
            }
            if (is_array($validated['feature_flags'] ?? null)) {
                $flags = array_merge($school->featureFlags(), $validated['feature_flags']);
                $mergedSettings['feature_flags'] = array_map('boolval', $flags);
                if (array_key_exists('elearn', $validated['feature_flags'])) {
                    $mergedSettings['elearn_enabled'] = (bool) $validated['feature_flags']['elearn'];
                }
            }
            $validated['settings'] = $mergedSettings;
        }
        unset($validated['module_scopes'], $validated['elearn_enabled'], $validated['feature_flags']);

        $school->update($validated);

        $school->load([
            'departments' => fn ($q) => $q->orderBy('sort_order')->orderBy('created_at'),
        ])->loadCount(['departments', 'members']);

        return response()->json($school, 200);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $school = School::findOrFail($id);
        $user = $request->user();

        $isOwnerMember = $school->members()
            ->where('users.id', $user->id)
            ->wherePivot('role', 'owner')
            ->exists();

        if ($user->role !== 'admin' && $school->owner_id !== $user->id && !$isOwnerMember) {
            abort(403, 'You are not authorized to delete this school.');
        }

        DB::transaction(function () use ($school) {
            $schoolId = $school->id;

            $groupIds = Schema::hasTable('groups')
                ? DB::table('groups')->where('school_id', $schoolId)->pluck('id')->all()
                : [];
            $amphiIds = Schema::hasTable('amphis')
                ? DB::table('amphis')->where('school_id', $schoolId)->pluck('id')->all()
                : [];
            $orderIds = Schema::hasTable('orders')
                ? DB::table('orders')->where('school_id', $schoolId)->pluck('id')->all()
                : [];
            $directUserIds = Schema::hasTable('users')
                ? DB::table('users')
                    ->where('school_id', $schoolId)
                    ->where('role', '!=', 'admin')
                    ->pluck('id')
                    ->all()
                : [];
            $pivotUserIds = Schema::hasTable('school_user')
                ? DB::table('school_user')
                    ->join('users', 'users.id', '=', 'school_user.user_id')
                    ->where('school_user.school_id', $schoolId)
                    ->where('users.role', '!=', 'admin')
                    ->pluck('users.id')
                    ->all()
                : [];
            $allSchoolUserIds = array_values(array_unique(array_merge($directUserIds, $pivotUserIds)));

            if (Schema::hasTable('school_user')) {
                DB::table('school_user')->where('school_id', $schoolId)->delete();
            }

            $sharedUserIds = (!empty($allSchoolUserIds) && Schema::hasTable('school_user'))
                ? DB::table('school_user')->whereIn('user_id', $allSchoolUserIds)->pluck('user_id')->unique()->all()
                : [];
            $tenantUserIds = array_values(array_diff($allSchoolUserIds, $sharedUserIds));

            $studentIds = (!empty($tenantUserIds) && Schema::hasTable('students'))
                ? DB::table('students')->whereIn('user_id', $tenantUserIds)->pluck('id')->all()
                : [];
            $clientIds = (!empty($tenantUserIds) && Schema::hasTable('clients'))
                ? DB::table('clients')->whereIn('user_id', $tenantUserIds)->pluck('id')->all()
                : [];

            if (!empty($clientIds) && Schema::hasTable('orders')) {
                $clientOrderIds = DB::table('orders')->whereIn('client_id', $clientIds)->pluck('id')->all();
                $orderIds = array_values(array_unique(array_merge($orderIds, $clientOrderIds)));
            }

            if (!empty($orderIds) && Schema::hasTable('order_product')) {
                DB::table('order_product')->whereIn('order_id', $orderIds)->delete();
            }
            if (Schema::hasTable('orders')) {
                DB::table('orders')
                    ->where(function ($q) use ($schoolId, $orderIds) {
                        $q->where('school_id', $schoolId);
                        if (!empty($orderIds)) {
                            $q->orWhereIn('id', $orderIds);
                        }
                    })
                    ->delete();
            }

            if (Schema::hasTable('tickets')) {
                DB::table('tickets')
                    ->where(function ($q) use ($schoolId, $groupIds, $studentIds) {
                        $q->where('school_id', $schoolId);
                        if (!empty($groupIds)) {
                            $q->orWhereIn('dawarat_id', $groupIds);
                        }
                        if (!empty($studentIds)) {
                            $q->orWhereIn('student_id', $studentIds);
                        }
                    })
                    ->delete();
            }

            if (Schema::hasTable('dawarat_presences') && (!empty($groupIds) || !empty($studentIds))) {
                DB::table('dawarat_presences')
                    ->where(function ($q) use ($groupIds, $studentIds) {
                        if (!empty($groupIds)) {
                            $q->orWhereIn('dawarat_id', $groupIds);
                        }
                        if (!empty($studentIds)) {
                            $q->orWhereIn('student_id', $studentIds);
                        }
                    })
                    ->delete();
            }

            if (Schema::hasTable('presences') && !empty($groupIds)) {
                $presenceIds = DB::table('presences')->whereIn('group_id', $groupIds)->pluck('id')->all();
                if (!empty($presenceIds) && Schema::hasTable('presence_student')) {
                    DB::table('presence_student')->whereIn('presence_id', $presenceIds)->delete();
                }
                DB::table('presences')->whereIn('group_id', $groupIds)->delete();
            }

            if (Schema::hasTable('schedule_sessions') && !empty($groupIds)) {
                $sessionIds = DB::table('schedule_sessions')->whereIn('group_id', $groupIds)->pluck('id')->all();
                if (!empty($sessionIds) && Schema::hasTable('exception_sessions')) {
                    DB::table('exception_sessions')->whereIn('session_id', $sessionIds)->delete();
                }
                DB::table('schedule_sessions')->whereIn('group_id', $groupIds)->delete();
            }

            if (Schema::hasTable('checkouts')) {
                DB::table('checkouts')
                    ->where(function ($q) use ($schoolId, $groupIds, $studentIds) {
                        $q->where('school_id', $schoolId);
                        if (!empty($groupIds)) {
                            $q->orWhereIn('group_id', $groupIds);
                        }
                        if (!empty($studentIds)) {
                            $q->orWhereIn('student_id', $studentIds);
                        }
                    })
                    ->delete();
            }

            if (Schema::hasTable('group_student') && (!empty($groupIds) || !empty($studentIds))) {
                DB::table('group_student')
                    ->where(function ($q) use ($groupIds, $studentIds) {
                        if (!empty($groupIds)) {
                            $q->orWhereIn('group_id', $groupIds);
                        }
                        if (!empty($studentIds)) {
                            $q->orWhereIn('student_id', $studentIds);
                        }
                    })
                    ->delete();
            }

            if (Schema::hasTable('sections') && !empty($amphiIds)) {
                DB::table('sections')->whereIn('amphi_id', $amphiIds)->delete();
            }

            if (Schema::hasTable('groups')) {
                DB::table('groups')->where('school_id', $schoolId)->delete();
            }
            if (Schema::hasTable('amphis')) {
                DB::table('amphis')->where('school_id', $schoolId)->delete();
            }

            $courseIds = Schema::hasTable('elearn_courses')
                ? DB::table('elearn_courses')->where('school_id', $schoolId)->pluck('id')->all()
                : [];
            $meetingIds = Schema::hasTable('elearn_meetings')
                ? DB::table('elearn_meetings')->where('school_id', $schoolId)->pluck('id')->all()
                : [];

            if (!empty($courseIds)) {
                if (Schema::hasTable('elearn_lesson_progress')) {
                    DB::table('elearn_lesson_progress')->whereIn('course_id', $courseIds)->delete();
                }
                if (Schema::hasTable('elearn_course_enrollments')) {
                    DB::table('elearn_course_enrollments')->whereIn('course_id', $courseIds)->delete();
                }
                if (Schema::hasTable('elearn_lessons')) {
                    DB::table('elearn_lessons')->whereIn('course_id', $courseIds)->delete();
                }
            }
            if (!empty($meetingIds)) {
                if (Schema::hasTable('elearn_meeting_participants')) {
                    DB::table('elearn_meeting_participants')->whereIn('meeting_id', $meetingIds)->delete();
                }
                if (Schema::hasTable('elearn_meeting_signals')) {
                    DB::table('elearn_meeting_signals')->whereIn('meeting_id', $meetingIds)->delete();
                }
            }

            foreach ([
                'elearn_lesson_progress',
                'elearn_course_enrollments',
                'elearn_courses',
                'elearn_meeting_participants',
                'elearn_meeting_signals',
                'elearn_meetings',
                'elearn_whiteboards',
                'fee_inscriptions',
                'receipts',
                'expenses',
                'products',
                'posts',
                'exams',
                'contacts',
            ] as $tableName) {
                if (Schema::hasTable($tableName) && Schema::hasColumn($tableName, 'school_id')) {
                    DB::table($tableName)->where('school_id', $schoolId)->delete();
                }
            }

            if (!empty($tenantUserIds)) {
                if (Schema::hasTable('receipts')) {
                    DB::table('receipts')->whereIn('user_id', $tenantUserIds)->delete();
                }
                if (Schema::hasTable('fee_inscriptions')) {
                    DB::table('fee_inscriptions')->whereIn('user_id', $tenantUserIds)->delete();
                }
                foreach (['clients', 'students', 'teachers', 'supervisors', 'phone_numbers', 'permissions', 'wallets', 'activities', 'notifications'] as $userChildTable) {
                    if (Schema::hasTable($userChildTable)) {
                        DB::table($userChildTable)->whereIn('user_id', $tenantUserIds)->delete();
                    }
                }
                if (Schema::hasTable('school_user')) {
                    DB::table('school_user')->whereIn('user_id', $tenantUserIds)->delete();
                }
                DB::table('users')->whereIn('id', $tenantUserIds)->delete();
            }

            if (Schema::hasTable('levels')) {
                DB::table('levels')->where('school_id', $schoolId)->delete();
            }

            if (!empty($sharedUserIds) && Schema::hasTable('users')) {
                foreach ($sharedUserIds as $sharedUserId) {
                    $fallbackPivot = Schema::hasTable('school_user')
                        ? DB::table('school_user')->where('user_id', $sharedUserId)->first()
                        : null;
                    DB::table('users')
                        ->where('id', $sharedUserId)
                        ->where('school_id', $schoolId)
                        ->update([
                            'school_id' => $fallbackPivot?->school_id,
                            'department_id' => $fallbackPivot?->department_id,
                        ]);
                }
            }

            if (Schema::hasTable('users')) {
                DB::table('users')
                    ->where('school_id', $schoolId)
                    ->update(['school_id' => null, 'department_id' => null]);
            }

            $school->delete();
        });

        return response()->json(['message' => 'School deleted successfully.'], 200);
    }

    public function switchSchool(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'department_id' => ['nullable', 'uuid'],
        ]);

        $school = School::query()
            ->with([
                'departments' => fn ($q) => $q
                    ->where('is_active', true)
                    ->orderBy('sort_order')
                    ->orderBy('created_at'),
            ])
            ->findOrFail($id);

        $user = $request->user();
        $this->authorizeSchoolAccess($user, $school);

        $membership = $school->members()->where('users.id', $user->id)->first();

        $departmentId = null;
        if (!empty($validated['department_id'])) {
            $departmentId = $school->departments()
                ->where('id', $validated['department_id'])
                ->value('id');

            if (!$departmentId) {
                return response()->json([
                    'message' => 'The selected department does not belong to this school.',
                ], 422);
            }
        } elseif ($membership && !empty($membership->pivot->department_id)) {
            $departmentId = $school->departments()
                ->where('id', $membership->pivot->department_id)
                ->value('id');
        }

        DB::transaction(function () use ($user, $school, $departmentId, $membership) {
            $user->school_id = $school->id;
            $user->department_id = $departmentId;
            $user->save();

            DB::table('school_user')
                ->where('user_id', $user->id)
                ->update(['is_default' => false]);

            if ($membership) {
                $school->members()->updateExistingPivot($user->id, [
                    'is_default' => true,
                ]);
            }
        });

        return response()->json([
            'school' => $school,
            'departments' => $school->departments,
        ], 200);
    }

    public function members(Request $request, string $id): JsonResponse
    {
        $school = School::findOrFail($id);
        $this->authorizeSchoolAccess($request->user(), $school);

        $members = $school->members()->get();

        return response()->json($members, 200);
    }

    public function addMember(ManageSchoolMemberRequest $request, string $id): JsonResponse
    {
        $school = School::findOrFail($id);
        $this->authorizeSchoolManagement($request->user(), $school);

        $validated = $request->validated();
        $departmentId = $validated['department_id'] ?? null;

        if ($departmentId !== null) {
            $belongsToSchool = $school->departments()->where('id', $departmentId)->exists();
            if (!$belongsToSchool) {
                return response()->json([
                    'message' => 'The selected department does not belong to this school.',
                ], 422);
            }
        }

        $role = $validated['role'] ?? 'member';

        DB::transaction(function () use ($school, $validated, $role, $departmentId) {
            $school->members()->syncWithoutDetaching([
                $validated['user_id'] => [
                    'role' => $role,
                    'department_id' => $departmentId,
                ],
            ]);

            $targetUser = User::find($validated['user_id']);
            if ($targetUser && $targetUser->school_id === null) {
                $targetUser->school_id = $school->id;
                if ($departmentId !== null) {
                    $targetUser->department_id = $departmentId;
                }
                $targetUser->save();
            }
        });

        $member = $school->members()->where('users.id', $validated['user_id'])->first();

        return response()->json([
            'message' => 'Member saved successfully.',
            'member' => $member,
            'members' => $school->members()->get(),
        ], 200);
    }

    public function removeMember(Request $request, string $id, string $userId): JsonResponse
    {
        $school = School::findOrFail($id);
        $this->authorizeSchoolManagement($request->user(), $school);

        if ($school->owner_id === $userId) {
            return response()->json([
                'message' => 'Cannot remove the primary owner from the school.',
            ], 422);
        }

        DB::transaction(function () use ($school, $userId) {
            $school->members()->detach($userId);

            $targetUser = User::find($userId);
            if ($targetUser && $targetUser->school_id === $school->id) {
                $fallbackMembership = DB::table('school_user')
                    ->where('user_id', $userId)
                    ->orderByDesc('is_default')
                    ->first();

                $targetUser->school_id = $fallbackMembership->school_id ?? null;
                $targetUser->department_id = $fallbackMembership->department_id ?? null;
                $targetUser->save();
            }
        });

        return response()->json(['message' => 'Member removed successfully.'], 200);
    }

    public function staff(Request $request, string $id): JsonResponse
    {
        $school = School::findOrFail($id);
        $this->authorizeStaffManagement($request->user(), $school);

        $search = trim((string) $request->query('search', ''));
        $schoolId = $school->id;

        $departmentNames = $school->departments()->pluck('name', 'id');

        $staffUsers = User::query()
            ->where(function ($q) use ($schoolId) {
                $q->where('users.school_id', $schoolId)
                    ->orWhereHas('schools', fn ($s) => $s->where('schools.id', $schoolId));
            })
            ->where(function ($q) use ($schoolId) {
                $q->whereIn('users.role', ['employee', 'sub-admin', 'admin'])
                    ->orWhereHas('schools', function ($s) use ($schoolId) {
                        $s->where('schools.id', $schoolId)
                            ->whereIn('school_user.role', ['owner', 'admin', 'employee']);
                    });
            })
            ->when($search !== '', function ($q) use ($search) {
                $like = '%' . strtolower($search) . '%';
                $q->where(function ($sub) use ($like) {
                    $sub->whereRaw('LOWER(firstname) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(lastname) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(email) LIKE ?', [$like]);
                });
            })
            ->with([
                'phone_numbers',
                'permissions' => fn ($q) => $this->scopePermissionsForSchool($q, $schoolId),
                'schools' => fn ($q) => $q->where('schools.id', $schoolId),
            ])
            ->orderBy('firstname')
            ->orderBy('lastname')
            ->get()
            ->map(function (User $staffUser) use ($school, $departmentNames) {
                $membership = $staffUser->schools->first();
                $schoolRole = $school->owner_id === $staffUser->id
                    ? 'owner'
                    : ($membership?->pivot?->role ?? ($staffUser->role === 'admin' ? 'admin' : 'employee'));

                $assignedDeptId = $membership?->pivot?->department_id ?? $staffUser->department_id;
                if ($assignedDeptId && ! $departmentNames->has($assignedDeptId)) {
                    $assignedDeptId = null;
                }

                $staffUser->setAttribute('school_role', $schoolRole);
                $staffUser->setAttribute('is_school_owner', $schoolRole === 'owner');
                $staffUser->setAttribute('department_id', $assignedDeptId);
                $staffUser->setAttribute(
                    'department_name',
                    $assignedDeptId ? ($departmentNames->get($assignedDeptId) ?? null) : null
                );
                $staffUser->setAttribute(
                    'school_permissions',
                    $staffUser->permissions->pluck('name')->unique()->values()->all()
                );

                return $staffUser;
            })
            ->values();

        return response()->json([
            'data' => $staffUsers,
            'school' => [
                'id' => $school->id,
                'name' => $school->name,
                'slug' => $school->slug,
            ],
        ], 200);
    }

    public function syncStaffPermissions(Request $request, string $id, string $userId): JsonResponse
    {
        $school = School::findOrFail($id);
        $actor = $request->user();
        $this->authorizeStaffManagement($actor, $school);

        $validated = $request->validate([
            'permissions' => ['required', 'array'],
            'permissions.*' => ['string', 'max:100'],
            'school_role' => ['nullable', 'string', 'in:owner,admin,employee,member'],
            'department_id' => ['nullable', 'uuid'],
        ]);

        $targetUser = User::findOrFail($userId);
        if (! $targetUser->belongsToSchool($school->id)) {
            abort(403, 'Staff member does not belong to this school.');
        }

        $isSchoolOwner = (string) $targetUser->id === (string) $school->owner_id
            || DB::table('school_user')
                ->where('school_id', $school->id)
                ->where('user_id', $targetUser->id)
                ->where('role', 'owner')
                ->exists();
        if ($isSchoolOwner) {
            abort(403, 'School owner permissions are full and cannot be modified.');
        }

        if ($actor->role !== 'admin' && $targetUser->role === 'admin') {
            abort(403, 'Only super-administrators can modify platform administrators.');
        }

        $hasDepartmentUpdate = array_key_exists('department_id', $validated);
        $departmentId = $validated['department_id'] ?? null;
        if ($hasDepartmentUpdate && $departmentId !== null) {
            $deptBelongsToSchool = $school->departments()->where('id', $departmentId)->exists();
            if (! $deptBelongsToSchool) {
                return response()->json([
                    'message' => 'The selected department does not belong to this school.',
                ], 422);
            }
        }

        $permissionNames = collect($validated['permissions'])
            ->map(fn ($name) => trim((string) $name))
            ->filter()
            ->unique()
            ->values();

        DB::transaction(function () use ($school, $actor, $targetUser, $permissionNames, $validated, $hasDepartmentUpdate, $departmentId) {
            $targetUser->permissions()
                ->where(function ($q) use ($school, $targetUser) {
                    $q->where('school_id', $school->id);
                    if ((string) $targetUser->school_id === (string) $school->id) {
                        $q->orWhereNull('school_id');
                    }
                })
                ->delete();

            if ($permissionNames->isNotEmpty()) {
                $targetUser->permissions()->createMany(
                    $permissionNames->map(fn ($name) => [
                        'name' => $name,
                        'school_id' => $school->id,
                    ])->all()
                );
            }

            $existingMembership = DB::table('school_user')
                ->where('school_id', $school->id)
                ->where('user_id', $targetUser->id)
                ->first();

            $pivotChanges = [];
            if (
                ! empty($validated['school_role'])
                && $targetUser->id !== $school->owner_id
                && ($actor->role === 'admin' || $school->owner_id === $actor->id)
            ) {
                $pivotChanges['role'] = $validated['school_role'];
            }
            if ($hasDepartmentUpdate) {
                $pivotChanges['department_id'] = $departmentId;
                if ((string) $targetUser->school_id === (string) $school->id) {
                    $targetUser->department_id = $departmentId;
                    $targetUser->save();
                }
            }

            if (! empty($pivotChanges)) {
                $school->members()->syncWithoutDetaching([
                    $targetUser->id => array_merge(
                        ['role' => $existingMembership->role ?? ($targetUser->role ?: 'employee')],
                        $pivotChanges
                    ),
                ]);
            }
        });

        $resolvedDepartmentId = $hasDepartmentUpdate
            ? $departmentId
            : (DB::table('school_user')
                ->where('school_id', $school->id)
                ->where('user_id', $targetUser->id)
                ->value('department_id') ?? $targetUser->department_id);

        $targetUser->load([
            'permissions' => fn ($q) => $this->scopePermissionsForSchool($q, $school->id),
            'phone_numbers',
        ]);

        return response()->json([
            'message' => 'Staff permissions updated successfully.',
            'user' => $targetUser,
            'permissions' => $permissionNames->all(),
            'school_id' => $school->id,
            'department_id' => $resolvedDepartmentId,
        ], 200);
    }

    private function scopePermissionsForSchool($query, string $schoolId)
    {
        return $query->where(function ($q) use ($schoolId) {
            $q->where('permissions.school_id', $schoolId)
                ->orWhere(function ($legacy) use ($schoolId) {
                    $legacy->whereNull('permissions.school_id')
                        ->whereExists(function ($u) use ($schoolId) {
                            $u->selectRaw('1')
                                ->from('users')
                                ->whereColumn('users.id', 'permissions.user_id')
                                ->where('users.school_id', $schoolId);
                        });
                });
        });
    }

    private function authorizeStaffManagement(User $user, School $school): void
    {
        if ($user->role === 'admin' || $school->owner_id === $user->id) {
            return;
        }

        $isSchoolManager = $school->members()
            ->where('users.id', $user->id)
            ->whereIn('school_user.role', ['owner', 'admin'])
            ->exists();

        if ($isSchoolManager) {
            return;
        }

        if ($user->role === 'employee' && $user->belongsToSchool($school->id)) {
            $hasStaffPerm = $this->scopePermissionsForSchool(
                $user->permissions()->whereIn('name', ['users', 'user-management', 'edit-users']),
                $school->id
            )->exists();

            if ($hasStaffPerm) {
                return;
            }
        }

        abort(403, 'You are not authorized to manage staff permissions for this school.');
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
            abort(403, 'You are not authorized to manage this school.');
        }
    }

    private function generateUniqueSchoolSlug(string $source): string
    {
        $base = Str::slug($source);
        if ($base === '') {
            $base = 'school-' . Str::lower(Str::random(6));
        }
        $base = Str::limit($base, 100, '');

        $usesSoftDeletes = in_array(SoftDeletes::class, class_uses_recursive(School::class), true);
        $candidate = $base;
        $counter = 2;

        while (true) {
            $query = $usesSoftDeletes ? School::withTrashed() : School::query();
            if (!$query->where('slug', $candidate)->exists()) {
                return $candidate;
            }
            $candidate = $base . '-' . $counter;
            $counter++;
        }
    }

    private function seedSchoolDefaults(School $school, string $userId): void
    {
        $homePreset = $this->resolveStarterPreset(['school-complex', 'school_home', 'school-home', 'home', 'school']);
        $this->createStarterLandingPage(
            $school,
            null,
            $homePreset,
            $school->name . ' - Home',
            'home',
            $homePreset['key'] ?? 'school_home',
            $userId
        );

        $defaultDepartments = StarterLandingTemplates::defaultDepartments();
        foreach ($defaultDepartments as $index => $spec) {
            $deptType = $spec['type'] ?? 'custom';
            $deptName = $spec['name'] ?? Str::title($deptType);
            $deptSlug = $this->generateUniqueDepartmentSlug($school, $spec['slug'] ?? $deptName);

            $department = Department::create([
                'school_id' => $school->id,
                'name' => $deptName,
                'slug' => $deptSlug,
                'type' => $deptType,
                'description' => $spec['description'] ?? null,
                'icon' => $spec['icon'] ?? null,
                'accent_color' => $spec['accent_color'] ?? $school->primary_color,
                'annex_key' => $spec['annex_key'] ?? $deptSlug,
                'is_active' => $spec['is_active'] ?? true,
                'sort_order' => $spec['sort_order'] ?? $index,
                'settings' => $spec['settings'] ?? [],
            ]);

            $presetKey = $spec['preset_key'] ?? $deptType;
            $deptPreset = $this->resolveStarterPreset([$presetKey, $deptType, 'custom', 'school']);
            $pageSlug = $this->generateUniqueLandingPageSlug($school, $department->slug === 'home' ? 'department-home' : $department->slug);

            $this->createStarterLandingPage(
                $school,
                $department,
                $deptPreset,
                $department->name,
                $pageSlug,
                $deptPreset['key'] ?? $presetKey,
                $userId
            );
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
        ?Department $department,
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
            'department_id' => $department?->id,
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
                'description' => $department?->description ?? $school->tagline ?? $school->description,
            ],
            'published_at' => now(),
            'created_by' => $userId,
            'updated_by' => $userId,
        ];

        return LandingPage::create(array_intersect_key($candidates, array_flip($allowedKeys)));
    }

    private function publishedLandingPagesQuery(School $school)
    {
        $table = (new LandingPage())->getTable();
        $query = $school->landingPages();

        if (Schema::hasColumn($table, 'status')) {
            $query->where('status', 'published');
        } elseif (Schema::hasColumn($table, 'is_published')) {
            $query->where('is_published', true);
        }

        return $query;
    }

    private function generateUniqueDepartmentSlug(School $school, string $source): string
    {
        $base = Str::slug($source);
        if ($base === '') {
            $base = 'department-' . Str::lower(Str::random(6));
        }
        $base = Str::limit($base, 100, '');

        $usesSoftDeletes = in_array(SoftDeletes::class, class_uses_recursive(Department::class), true);
        $candidate = $base;
        $counter = 2;

        while (true) {
            $query = $usesSoftDeletes ? Department::withTrashed() : Department::query();
            if (!$query->where('school_id', $school->id)->where('slug', $candidate)->exists()) {
                return $candidate;
            }
            $candidate = $base . '-' . $counter;
            $counter++;
        }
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
}
