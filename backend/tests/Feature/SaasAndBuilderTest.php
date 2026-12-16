<?php

use App\Models\Department;
use App\Models\LandingPage;
use App\Models\LandingPageTemplate;
use App\Models\Level;
use App\Models\School;
use App\Models\User;
use App\Models\Wallet;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

function makeSaasAdmin(string $emailSuffix = 'saas'): User
{
    $user = User::create([
        'firstname' => 'Admin',
        'lastname' => 'Owner',
        'birthplace' => 'Algiers',
        'birthdate' => '1990-01-01',
        'gender' => 'male',
        'email' => uniqid($emailSuffix . '_') . '@niro.edu',
        'password' => Hash::make('password123'),
        'role' => 'admin',
    ]);
    $user->email_verified_at = now();
    $user->save();

    $user->wallet()->firstOrCreate([], ['balance' => 0]);

    return $user;
}

test('creating a school seeds default departments and published landing pages and updates bootstrap', function () {
    $admin = makeSaasAdmin();
    Passport::actingAs($admin, [], 'api');

    $res = $this->postJson('/api/schools', [
        'name' => 'Atlas International Complex',
        'tagline' => 'Science, Languages, and Skills',
        'primary_color' => '#1d4ed8',
        'secondary_color' => '#f59e0b',
        'seed_defaults' => true,
    ]);

    $res->assertCreated()
        ->assertJsonPath('name', 'Atlas International Complex')
        ->assertJsonPath('slug', 'atlas-international-complex')
        ->assertJsonCount(5, 'departments');

    $schoolId = $res->json('id');

    expect(LandingPage::where('school_id', $schoolId)->where('status', 'published')->count())->toBe(6);

    $this->getJson('/api/bootstrap')
        ->assertOk()
        ->assertJsonPath('active_school_id', $schoolId)
        ->assertJsonCount(1, 'schools')
        ->assertJsonCount(5, 'schools.0.departments');
});

test('tenant isolation via X-School-Id separates domain data between schools', function () {
    $admin = makeSaasAdmin();
    Passport::actingAs($admin, [], 'api');

    $schoolA = School::create(['name' => 'School Alpha', 'slug' => 'school-alpha', 'owner_id' => $admin->id]);
    $schoolB = School::create(['name' => 'School Beta', 'slug' => 'school-beta', 'owner_id' => $admin->id]);

    $this->withHeaders(['X-School-Id' => $schoolA->id])
        ->postJson('/api/levels', [
            'education' => 'High School',
            'year' => 3,
            'specialty' => 'Math',
        ])
        ->assertSuccessful();

    expect(Level::withoutTenantScope()->where('school_id', $schoolA->id)->count())->toBe(1);

    $resA = $this->withHeaders(['X-School-Id' => $schoolA->id])->getJson('/api/levels');
    $resA->assertOk()->assertJsonCount(1, 'data');

    $resB = $this->withHeaders(['X-School-Id' => $schoolB->id])->getJson('/api/levels');
    $resB->assertOk()->assertJsonCount(0, 'data');
});

test('departments can be created, updated, and reordered under a school', function () {
    $admin = makeSaasAdmin();
    Passport::actingAs($admin, [], 'api');

    $school = School::create([
        'name' => 'Horizon Campus',
        'slug' => 'horizon-campus',
        'owner_id' => $admin->id,
        'max_departments' => 5,
    ]);

    $d1 = $this->postJson("/api/schools/{$school->id}/departments", [
        'name' => 'STEM Academy',
        'type' => 'academy',
        'seed_landing_page' => true,
    ])->assertCreated();

    $d2 = $this->postJson("/api/schools/{$school->id}/departments", [
        'name' => 'Pro Coding Lab',
        'type' => 'profession',
        'seed_landing_page' => true,
    ])->assertCreated();

    $this->postJson("/api/schools/{$school->id}/departments/reorder", [
        'order' => [$d2->json('id'), $d1->json('id')],
    ])->assertOk();

    expect(Department::find($d2->json('id'))->sort_order)->toBe(0);
    expect(Department::find($d1->json('id'))->sort_order)->toBe(1);
});

test('landing page builder supports drafts, publish, revisions, restore, templates, and public rendering', function () {
    $admin = makeSaasAdmin();
    Passport::actingAs($admin, [], 'api');

    $schoolRes = $this->postJson('/api/schools', [
        'name' => 'Niro Elite',
        'slug' => 'niro-elite',
        'seed_defaults' => true,
    ])->assertCreated();

    $schoolId = $schoolRes->json('id');
    $deptSlug = $schoolRes->json('departments.0.slug');

    $pageRes = $this->postJson('/api/landing-pages', [
        'school_id' => $schoolId,
        'title' => 'Spring Open Day',
        'slug' => 'spring-open-day',
        'preset_key' => 'school-complex',
    ])->assertCreated();

    $pageId = $pageRes->json('id');

    $updatedDraft = [
        [
            'id' => 'sec-1',
            'type' => 'section',
            'settings' => [],
            'styles' => [],
            'columns' => [
                [
                    'id' => 'col-1',
                    'type' => 'column',
                    'width' => 100,
                    'settings' => [],
                    'styles' => [],
                    'widgets' => [
                        [
                            'id' => 'w-1',
                            'type' => 'heading',
                            'settings' => ['text' => 'Updated Spring Headline', 'tag' => 'h1'],
                            'styles' => [],
                        ],
                    ],
                ],
            ],
        ],
    ];

    $this->putJson("/api/landing-pages/{$pageId}", [
        'draft_schema' => $updatedDraft,
        'create_revision' => true,
        'revision_label' => 'Edited hero',
    ])->assertOk();

    $this->postJson("/api/landing-pages/{$pageId}/publish")
        ->assertOk()
        ->assertJsonPath('status', 'published')
        ->assertJsonPath('published_schema.0.columns.0.widgets.0.settings.text', 'Updated Spring Headline');

    $revisions = $this->getJson("/api/landing-pages/{$pageId}/revisions")
        ->assertOk()
        ->json();

    expect(count($revisions))->toBeGreaterThanOrEqual(2);
    $firstRevisionId = end($revisions)['id'];

    $this->postJson("/api/landing-pages/{$pageId}/revisions/{$firstRevisionId}/restore")
        ->assertOk();

    // Save custom template and list templates
    $tplRes = $this->postJson('/api/builder/templates', [
        'school_id' => $schoolId,
        'name' => 'Spring Hero Layout',
        'category' => 'page',
        'schema' => $updatedDraft,
    ])->assertCreated();

    expect(LandingPageTemplate::find($tplRes->json('id')))->not->toBeNull();

    $this->getJson("/api/builder/templates?school_id={$schoolId}")
        ->assertOk()
        ->assertJsonFragment(['name' => 'Spring Hero Layout']);

    // Public composite endpoints for school home, subpage, and department
    $this->getJson('/api/public/pages/niro-elite')
        ->assertOk()
        ->assertJsonStructure(['school', 'departments', 'page', 'live_data' => ['groups', 'teachers', 'dawarat', 'products']]);

    $this->getJson('/api/public/pages/niro-elite/p/spring-open-day')
        ->assertOk()
        ->assertJsonPath('page.slug', 'spring-open-day');

    $this->getJson("/api/public/pages/niro-elite/{$deptSlug}")
        ->assertOk()
        ->assertJsonPath('department.slug', $deptSlug);
});

it('resolves $request->user() from the api guard in AuthApiToken and exposes api broadcasting auth', function () {
    $admin = makeSaasAdmin('guard-fix');

    // Simulate production Bearer token auth where only 'api' guard is populated while default guard stays 'web'
    auth()->shouldUse('web');
    auth('api')->setUser($admin);

    $this->getJson('/api/schools?perPage=all')->assertOk();

    expect(collect(app('router')->getRoutes()->getRoutesByMethod()['POST'] ?? [])->keys())
        ->toContain('api/broadcasting/auth');
});

test('deleting a school cleans up child elearn tables without school_id column', function () {
    $admin = makeSaasAdmin('school-delete');
    Passport::actingAs($admin, [], 'api');

    $schoolRes = $this->postJson('/api/schools', [
        'name' => 'Disposable School',
        'slug' => 'disposable-school',
        'plan' => 'enterprise',
        'seed_defaults' => false,
    ])->assertCreated();

    $schoolId = $schoolRes->json('id');

    $this->deleteJson("/api/schools/{$schoolId}")
        ->assertOk()
        ->assertJsonFragment(['message' => 'School deleted successfully.']);

    expect(School::find($schoolId))->toBeNull();
});
