<?php

use App\Models\Department;
use App\Models\School;
use App\Models\User;
use Database\Seeders\DemoDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

function makeSchoolWithOwnerAndLimit(int $maxDepartments = 3): array
{
    $owner = User::create([
        'firstname' => 'Owner',
        'lastname' => 'Principal',
        'email' => 'owner.' . Str::lower(Str::random(6)) . '@niro.test',
        'birthdate' => '1988-01-15',
        'birthplace' => 'Algiers',
        'address' => 'Hydra',
        'gender' => 'male',
        'role' => 'employee',
        'password' => Hash::make('secret123'),
    ]);
    $owner->forceFill(['email_verified_at' => now()])->save();

    $school = School::create([
        'name' => 'Test Academy ' . Str::upper(Str::random(4)),
        'slug' => 'test-acad-' . Str::lower(Str::random(6)),
        'plan' => 'growth',
        'status' => 'active',
        'owner_id' => $owner->id,
        'max_departments' => $maxDepartments,
        'max_students' => 500,
    ]);

    $owner->forceFill(['school_id' => $school->id])->save();
    $school->members()->syncWithoutDetaching([
        $owner->id => ['role' => 'owner', 'is_default' => true],
    ]);

    return [$school, $owner];
}

test('department CRUD supports physical/virtual modes, exclusive default flag, reorder, fallback default on delete, and max_departments quota', function () {
    [$school, $owner] = makeSchoolWithOwnerAndLimit(2);

    Passport::actingAs($owner, [], 'api');

    // 1. Create physical default department
    $res1 = $this->withHeaders(['X-School-Id' => $school->id])
        ->postJson("/api/schools/{$school->id}/departments", [
            'name' => 'Main Physical Campus',
            'type' => 'school',
            'location_type' => 'physical',
            'is_default' => true,
            'is_active' => true,
            'seed_landing_page' => false,
        ])
        ->assertCreated()
        ->assertJsonPath('location_type', 'physical')
        ->assertJsonPath('is_default', true);

    $dept1Id = $res1->json('id');

    // 2. Create virtual department marked as new default -> clears dept1 is_default
    $res2 = $this->withHeaders(['X-School-Id' => $school->id])
        ->postJson("/api/schools/{$school->id}/departments", [
            'name' => 'Virtual Online Branch',
            'type' => 'academy',
            'location_type' => 'virtual',
            'is_default' => true,
            'is_active' => true,
            'seed_landing_page' => false,
        ])
        ->assertCreated()
        ->assertJsonPath('location_type', 'virtual')
        ->assertJsonPath('is_default', true);

    $dept2Id = $res2->json('id');

    expect((bool) Department::findOrFail($dept1Id)->is_default)->toBeFalse()
        ->and((bool) Department::findOrFail($dept2Id)->is_default)->toBeTrue();

    // 3. Quota enforcement (max_departments = 2) -> 422 on 3rd create
    $this->withHeaders(['X-School-Id' => $school->id])
        ->postJson("/api/schools/{$school->id}/departments", [
            'name' => 'Overflow Branch',
            'type' => 'custom',
            'location_type' => 'physical',
            'seed_landing_page' => false,
        ])
        ->assertStatus(422)
        ->assertJsonPath('max_departments', 2);

    // 4. Update & reorder departments
    $this->withHeaders(['X-School-Id' => $school->id])
        ->putJson("/api/schools/{$school->id}/departments/{$dept1Id}", [
            'name' => 'Main Campus Updated',
            'location_type' => 'physical',
            'is_active' => false,
        ])
        ->assertOk()
        ->assertJsonPath('name', 'Main Campus Updated')
        ->assertJsonPath('is_active', false);

    $this->withHeaders(['X-School-Id' => $school->id])
        ->postJson("/api/schools/{$school->id}/departments/reorder", [
            'order' => [$dept2Id, $dept1Id],
        ])
        ->assertOk();

    expect((int) Department::findOrFail($dept2Id)->sort_order)->toBe(0)
        ->and((int) Department::findOrFail($dept1Id)->sort_order)->toBe(1);

    // 5. Delete current default department -> remaining department becomes default automatically
    $this->withHeaders(['X-School-Id' => $school->id])
        ->deleteJson("/api/schools/{$school->id}/departments/{$dept2Id}")
        ->assertOk();

    expect((bool) Department::findOrFail($dept1Id)->is_default)->toBeTrue();
});

test('school staff RBAC syncs permissions, department scope, and enforces owner immutability & cross-school isolation', function () {
    $this->seed(DemoDataSeeder::class);

    $school1 = School::where('slug', 'niro-complex')->firstOrFail();
    $school2 = School::where('slug', 'atlas-stem')->firstOrFail();

    $school1Admin = User::where('email', 'admin.niro@niro.test')->firstOrFail();
    $school2Admin = User::where('email', 'admin.atlas@niro.test')->firstOrFail();
    $employee = User::where('email', 'sarah.manager@niro.test')->firstOrFail();
    $owner = User::findOrFail($school1->owner_id);

    $dept1 = $school1->departments()->orderBy('sort_order')->firstOrFail();
    $otherSchoolDept = $school2->departments()->orderBy('sort_order')->firstOrFail();

    Passport::actingAs($school1Admin, [], 'api');

    // 1. Staff listing includes department metadata & owner flag
    $staffRes = $this->withHeaders(['X-School-Id' => $school1->id])
        ->getJson("/api/schools/{$school1->id}/staff")
        ->assertOk();

    $ownerRow = collect($staffRes->json('data'))->firstWhere('id', $owner->id);
    expect($ownerRow)->not->toBeNull()
        ->and($ownerRow['school_role'])->toBe('owner')
        ->and($ownerRow['is_school_owner'])->toBeTrue();

    // 2. Owner immutability: cannot sync owner permissions, cannot edit owner permissions via UserController, cannot delete owner
    $this->withHeaders(['X-School-Id' => $school1->id])
        ->putJson("/api/schools/{$school1->id}/staff/{$owner->id}/permissions", [
            'permissions' => ['students'],
        ])
        ->assertStatus(403);

    $this->withHeaders(['X-School-Id' => $school1->id])
        ->putJson("/api/users/{$owner->id}", [
            'firstname' => $owner->firstname,
            'lastname' => $owner->lastname,
            'address' => $owner->address ?? 'Hydra',
            'birthplace' => $owner->birthplace ?? 'Algiers',
            'birthdate' => $owner->birthdate ?? '1985-01-01',
            'gender' => $owner->gender ?? 'male',
            'permissions' => ['students'],
        ])
        ->assertStatus(403);

    $this->withHeaders(['X-School-Id' => $school1->id])
        ->deleteJson("/api/users/{$owner->id}")
        ->assertStatus(403);

    // 3. Cross-school department rejected on staff permission sync (422)
    $this->withHeaders(['X-School-Id' => $school1->id])
        ->putJson("/api/schools/{$school1->id}/staff/{$employee->id}/permissions", [
            'permissions' => ['students', 'groups'],
            'department_id' => $otherSchoolDept->id,
        ])
        ->assertStatus(422);

    // 4. Valid staff sync persists permissions, department scope, and role
    $this->withHeaders(['X-School-Id' => $school1->id])
        ->putJson("/api/schools/{$school1->id}/staff/{$employee->id}/permissions", [
            'permissions' => ['students', 'groups', 'attendance'],
            'department_id' => $dept1->id,
            'school_role' => 'employee',
        ])
        ->assertOk()
        ->assertJsonPath('department_id', $dept1->id)
        ->assertJsonPath('permissions', ['students', 'groups', 'attendance']);

    $pivot = DB::table('school_user')
        ->where('school_id', $school1->id)
        ->where('user_id', $employee->id)
        ->first();
    expect($pivot)->not->toBeNull()
        ->and($pivot->department_id)->toBe($dept1->id);

    $refetched = $this->withHeaders(['X-School-Id' => $school1->id])
        ->getJson("/api/schools/{$school1->id}/staff")
        ->assertOk();
    $empRow = collect($refetched->json('data'))->firstWhere('id', $employee->id);
    expect($empRow['department_id'])->toBe($dept1->id)
        ->and($empRow['department_name'])->toBe($dept1->name)
        ->and($empRow['school_permissions'])->toEqualCanonicalizing(['students', 'groups', 'attendance']);

    // 5. Cross-school tenant isolation: school2 admin gets 403 on school1 departments & staff
    Passport::actingAs($school2Admin, [], 'api');
    $this->withHeaders(['X-School-Id' => $school2->id])
        ->getJson("/api/schools/{$school1->id}/departments")
        ->assertStatus(403);
    $this->withHeaders(['X-School-Id' => $school2->id])
        ->getJson("/api/schools/{$school1->id}/staff")
        ->assertStatus(403);
    $this->withHeaders(['X-School-Id' => $school2->id])
        ->putJson("/api/schools/{$school1->id}/staff/{$employee->id}/permissions", [
            'permissions' => ['students'],
        ])
        ->assertStatus(403);
});
