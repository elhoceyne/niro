<?php

use App\Models\Department;
use App\Models\Level;
use App\Models\School;
use App\Models\Teacher;
use App\Models\User;
use Database\Seeders\DemoDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

test('school levels, teachers with default cut, and groups with percentage/fixed cuts and billing intervals work cleanly', function () {
    $this->seed(DemoDataSeeder::class);

    $school1 = School::where('slug', 'niro-complex')->firstOrFail();
    $school1Admin = User::where('email', 'admin.niro@niro.test')->firstOrFail();
    $dept1 = $school1->departments()->orderBy('sort_order')->firstOrFail();

    Passport::actingAs($school1Admin, [], 'api');

    $headers = [
        'X-School-Id' => $school1->id,
        'X-Department-Id' => $dept1->id,
    ];

    // 1. Levels CRUD (note: DemoDataSeeder seeds primary years 1-3, so higher education year 5 is unique)
    $this->withHeaders($headers)
        ->postJson('/api/levels', [
            'education' => 'higher education',
            'year' => 5,
            'specialty' => null,
        ])
        ->assertOk();

    $level = Level::withoutGlobalScope('tenant')
        ->where('school_id', $school1->id)
        ->where('education', 'higher education')
        ->where('year', 5)
        ->firstOrFail();

    $this->withHeaders($headers)
        ->putJson("/api/levels/{$level->id}", [
            'education' => 'higher education',
            'year' => 4,
            'specialty' => null,
        ])
        ->assertOk();

    expect((int) $level->fresh()->year)->toBe(4);

    // 2. Teacher creation via /api/users with role=teacher, percentage, modules, levels
    $teacherEmail = 'teacher.' . Str::lower(Str::random(6)) . '@niro.test';
    $teacherUserRes = $this->withHeaders($headers)
        ->postJson('/api/users', [
            'role' => 'teacher',
            'firstname' => 'Adel',
            'lastname' => 'Khelifi',
            'email' => $teacherEmail,
            'birthdate' => '1989-02-10',
            'birthplace' => 'Blida',
            'address' => 'Blida Center',
            'gender' => 'male',
            'phone_numbers' => ['0555998877'],
            'percentage' => 70,
            'modules' => ['mathematics', 'physics'],
            'levels' => ['higher education'],
        ])
        ->assertCreated();

    $teacherUserId = $teacherUserRes->json('id');

    $teachersRes = $this->withHeaders($headers)
        ->getJson('/api/teachers?perPage=50')
        ->assertOk();

    $createdTeacher = collect($teachersRes->json('data'))
        ->firstWhere('user_id', $teacherUserId);
    expect($createdTeacher)->not->toBeNull()
        ->and((int) $createdTeacher['percentage'])->toBe(70)
        ->and($createdTeacher['modules'])->toContain('mathematics');

    $teacherId = $createdTeacher['id'];

    // 3. Group with fixed cut (per_session) + custom_weeks billing interval
    $fixedGroupRes = $this->withHeaders($headers)
        ->postJson('/api/groups', [
            'name' => 'Math Fixed Custom',
            'teacher_id' => $teacherId,
            'level_id' => $level->id,
            'type' => 'normal',
            'module' => 'mathematics',
            'capacity' => 25,
            'nb_session' => 6,
            'price_per_month' => 4500,
            'teacher_cut_type' => 'fixed',
            'teacher_fixed_cut' => 1200,
            'teacher_fixed_scope' => 'per_session',
            'percentage' => 0,
            'billing_interval' => 'custom_weeks',
            'billing_interval_count' => 5,
        ])
        ->assertOk()
        ->assertJsonPath('teacher_cut_type', 'fixed')
        ->assertJsonPath('teacher_fixed_scope', 'per_session')
        ->assertJsonPath('billing_interval', 'custom_weeks');

    expect((float) $fixedGroupRes->json('teacher_fixed_cut'))->toBe(1200.0)
        ->and((int) $fixedGroupRes->json('billing_interval_count'))->toBe(5);

    // 4. Group with percentage cut + monthly interval
    $pctGroupRes = $this->withHeaders($headers)
        ->postJson('/api/groups', [
            'name' => 'Physics Percentage Monthly',
            'teacher_id' => $teacherId,
            'level_id' => $level->id,
            'type' => 'special',
            'module' => 'physics',
            'capacity' => 18,
            'nb_session' => 4,
            'price_per_month' => 3800,
            'teacher_cut_type' => 'percentage',
            'percentage' => 65,
            'billing_interval' => 'monthly',
            'billing_interval_count' => 1,
        ])
        ->assertOk()
        ->assertJsonPath('teacher_cut_type', 'percentage')
        ->assertJsonPath('billing_interval', 'monthly');

    expect((int) $pctGroupRes->json('percentage'))->toBe(65);
});

test('cross-department room booking rejects conflicts with 409 and rejects cross-school room_department_id with 422', function () {
    $this->seed(DemoDataSeeder::class);

    $school1 = School::where('slug', 'niro-complex')->firstOrFail();
    $school2 = School::where('slug', 'atlas-stem')->firstOrFail();
    $school1Admin = User::where('email', 'admin.niro@niro.test')->firstOrFail();

    $depts = $school1->departments()->orderBy('sort_order')->get();
    $dept1 = $depts->get(0);
    $dept2 = $depts->get(1) ?? Department::create([
        'school_id' => $school1->id,
        'name' => 'Secondary Dept',
        'slug' => 'secondary-' . Str::lower(Str::random(5)),
        'type' => 'academy',
        'location_type' => 'physical',
        'is_active' => true,
    ]);
    $otherSchoolDept = $school2->departments()->orderBy('sort_order')->firstOrFail();

    Passport::actingAs($school1Admin, [], 'api');

    $level = Level::withoutGlobalScope('tenant')
        ->where('school_id', $school1->id)
        ->where('department_id', $dept1->id)
        ->firstOrFail();
    $level2 = Level::withoutGlobalScope('tenant')
        ->where('school_id', $school1->id)
        ->where('department_id', $dept2->id)
        ->first();
    if (! $level2) {
        $this->withHeaders([
            'X-School-Id' => $school1->id,
            'X-Department-Id' => $dept2->id,
        ])->postJson('/api/levels', [
            'education' => 'high school',
            'year' => 3,
            'specialty' => 'mathematics',
        ])->assertOk();
        $level2 = Level::withoutGlobalScope('tenant')
            ->where('school_id', $school1->id)
            ->where('department_id', $dept2->id)
            ->firstOrFail();
    }
    $teacher = Teacher::whereHas('user', fn ($q) => $q->where('school_id', $school1->id))->firstOrFail();

    // Create Group A in dept1
    $groupARes = $this->withHeaders([
        'X-School-Id' => $school1->id,
        'X-Department-Id' => $dept1->id,
    ])->postJson('/api/groups', [
        'name' => 'Room Test Group A',
        'teacher_id' => $teacher->id,
        'level_id' => $level->id,
        'type' => 'normal',
        'module' => 'mathematics',
        'capacity' => 20,
        'nb_session' => 4,
        'price_per_month' => 3000,
        'teacher_cut_type' => 'percentage',
        'percentage' => 60,
    ])->assertOk();
    $groupAId = $groupARes->json('id');

    // Create Group B in dept2
    $groupBRes = $this->withHeaders([
        'X-School-Id' => $school1->id,
        'X-Department-Id' => $dept2->id,
    ])->postJson('/api/groups', [
        'name' => 'Room Test Group B',
        'teacher_id' => $teacher->id,
        'level_id' => $level2->id,
        'type' => 'normal',
        'module' => 'physics',
        'capacity' => 20,
        'nb_session' => 4,
        'price_per_month' => 3000,
        'teacher_cut_type' => 'percentage',
        'percentage' => 60,
    ])->assertOk();
    $groupBId = $groupBRes->json('id');

    // Cross-school room_department_id -> 422
    $this->withHeaders([
        'X-School-Id' => $school1->id,
        'X-Department-Id' => $dept1->id,
    ])->postJson("/api/groups/{$groupAId}/sessions", [
        'classroom' => 'A1',
        'starts_at' => '2027-04-05T10:00:00',
        'ends_at' => '2027-04-05T11:30:00',
        'repeating' => 'weekly',
        'room_department_id' => $otherSchoolDept->id,
    ])->assertStatus(422);

    // Group A books A1 with room_department_id = dept2 -> 200
    $this->withHeaders([
        'X-School-Id' => $school1->id,
        'X-Department-Id' => $dept1->id,
    ])->postJson("/api/groups/{$groupAId}/sessions", [
        'classroom' => 'A1',
        'starts_at' => '2027-04-05T10:00:00',
        'ends_at' => '2027-04-05T11:30:00',
        'repeating' => 'weekly',
        'room_department_id' => $dept2->id,
    ])->assertOk();

    // Group B tries overlapping booking in A1 -> 409 conflict
    $this->withHeaders([
        'X-School-Id' => $school1->id,
        'X-Department-Id' => $dept2->id,
    ])->postJson("/api/groups/{$groupBId}/sessions", [
        'classroom' => 'A1',
        'starts_at' => '2027-04-05T10:30:00',
        'ends_at' => '2027-04-05T12:00:00',
        'repeating' => 'weekly',
    ])
        ->assertStatus(409)
        ->assertJsonPath('conflict.classroom', 'A1')
        ->assertJsonPath('conflict.group_id', $groupAId);

    // Group B books A2 at same time -> 200
    $bSessionRes = $this->withHeaders([
        'X-School-Id' => $school1->id,
        'X-Department-Id' => $dept2->id,
    ])->postJson("/api/groups/{$groupBId}/sessions", [
        'classroom' => 'A2',
        'starts_at' => '2027-04-05T10:30:00',
        'ends_at' => '2027-04-05T12:00:00',
        'repeating' => 'weekly',
    ])->assertOk();
    $bSessionId = $bSessionRes->json('id');

    // Moving Group B's session into A1 at overlapping slot -> 409
    $this->withHeaders([
        'X-School-Id' => $school1->id,
        'X-Department-Id' => $dept2->id,
    ])->putJson("/api/sessions/{$bSessionId}", [
        'classroom' => 'A1',
        'starts_at' => '2027-04-05T10:30:00',
        'ends_at' => '2027-04-05T12:00:00',
    ])
        ->assertStatus(409)
        ->assertJsonPath('conflict.classroom', 'A1');

    // Moving Group B's session with cross-school room_department_id -> 422
    $this->withHeaders([
        'X-School-Id' => $school1->id,
        'X-Department-Id' => $dept2->id,
    ])->putJson("/api/sessions/{$bSessionId}", [
        'classroom' => 'A2',
        'starts_at' => '2027-04-05T10:30:00',
        'ends_at' => '2027-04-05T12:00:00',
        'room_department_id' => $otherSchoolDept->id,
    ])->assertStatus(422);
});
