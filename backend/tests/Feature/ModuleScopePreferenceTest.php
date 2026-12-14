<?php

use App\Models\Department;
use App\Models\Product;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

function makeModuleScopeAdmin(): User
{
    $user = User::create([
        'firstname' => 'Scope',
        'lastname' => 'Admin',
        'birthplace' => 'Algiers',
        'birthdate' => '1990-01-01',
        'gender' => 'male',
        'email' => uniqid('scope_') . '@niro.edu',
        'password' => Hash::make('password123'),
        'role' => 'admin',
    ]);
    $user->email_verified_at = now();
    $user->save();

    return $user;
}

test('school normalizes module_scopes preferences and updates them via API', function () {
    $admin = makeModuleScopeAdmin();
    Passport::actingAs($admin, [], 'api');

    $createRes = $this->postJson('/api/schools', [
        'name' => 'Multi Dept Preference School',
        'seed_defaults' => false,
        'settings' => [
            'module_scopes' => [
                'groups' => 'department',
                'teachers' => 'department',
                'library' => 'global',
                'dawarat' => 'global',
            ],
        ],
    ])->assertCreated();

    expect($createRes->json('module_scopes.library'))->toBe('global');
    expect($createRes->json('module_scopes.groups'))->toBe('department');

    $schoolId = $createRes->json('id');

    $updateRes = $this->putJson("/api/schools/{$schoolId}", [
        'module_scopes' => [
            'library' => 'department',
            'dawarat' => 'department',
        ],
    ])->assertOk();

    expect($updateRes->json('module_scopes.library'))->toBe('department');
    expect($updateRes->json('module_scopes.dawarat'))->toBe('department');
    expect($updateRes->json('module_scopes.groups'))->toBe('department');
});

test('global library shares products across departments whereas department-scoped library isolates them', function () {
    $admin = makeModuleScopeAdmin();
    Passport::actingAs($admin, [], 'api');

    $school = School::create([
        'name' => 'Preference Isolation Campus',
        'slug' => 'preference-isolation-' . uniqid(),
        'owner_id' => $admin->id,
        'settings' => [
            'module_scopes' => [
                'groups' => 'department',
                'teachers' => 'department',
                'library' => 'global',
                'dawarat' => 'global',
            ],
        ],
    ]);

    $deptA = Department::create([
        'school_id' => $school->id,
        'name' => 'Sciences',
        'slug' => 'sciences-' . uniqid(),
        'type' => 'school',
    ]);
    $deptB = Department::create([
        'school_id' => $school->id,
        'name' => 'Languages',
        'slug' => 'languages-' . uniqid(),
        'type' => 'academy',
    ]);

    // 1. With library = global, creating a product in Dept A shares it with Dept B
    $this->withHeaders([
        'X-School-Id' => $school->id,
        'X-Department-Id' => $deptA->id,
    ])->postJson('/api/products', [
        'name' => 'Global Shared Workbook',
        'price' => 1500,
        'qte' => 25,
        'level' => 'All',
    ])->assertCreated();

    $deptBGlobalList = $this->withHeaders([
        'X-School-Id' => $school->id,
        'X-Department-Id' => $deptB->id,
    ])->getJson('/api/products')->assertOk();

    $namesB = collect($deptBGlobalList->json('data'))->pluck('name')->all();
    expect($namesB)->toContain('Global Shared Workbook');

    // 2. Switching library -> department isolates new products per department
    $this->putJson("/api/schools/{$school->id}", [
        'settings' => [
            'module_scopes' => [
                'library' => 'department',
            ],
        ],
    ])->assertOk();

    $this->withHeaders([
        'X-School-Id' => $school->id,
        'X-Department-Id' => $deptA->id,
    ])->postJson('/api/products', [
        'name' => 'Science Only Kit',
        'price' => 2400,
        'qte' => 10,
        'level' => '3AS',
    ])->assertCreated();

    $createdKit = Product::withoutTenantScope()->where('name', 'Science Only Kit')->first();
    expect($createdKit)->not->toBeNull();
    expect($createdKit->department_id)->toBe($deptA->id);

    $deptAIsolatedList = $this->withHeaders([
        'X-School-Id' => $school->id,
        'X-Department-Id' => $deptA->id,
    ])->getJson('/api/products')->assertOk();
    expect(collect($deptAIsolatedList->json('data'))->pluck('name')->all())->toContain('Science Only Kit');

    $deptBIsolatedList = $this->withHeaders([
        'X-School-Id' => $school->id,
        'X-Department-Id' => $deptB->id,
    ])->getJson('/api/products')->assertOk();
    expect(collect($deptBIsolatedList->json('data'))->pluck('name')->all())->not->toContain('Science Only Kit');
});
