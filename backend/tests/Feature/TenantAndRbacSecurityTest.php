<?php

use App\Models\School;
use App\Models\User;
use Database\Seeders\DemoDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

test('unauthenticated requests to protected endpoints return 401', function () {
    $this->getJson('/api/bootstrap')->assertStatus(401);
    $this->getJson('/api/users')->assertStatus(401);
    $this->getJson('/api/schools')->assertStatus(401);
    $this->postJson('/api/schools', ['name' => 'Unauthorized School'])->assertStatus(401);
    $this->getJson('/api/statistics/overview')->assertStatus(401);
    $this->getJson('/api/statistics/dashboard')->assertStatus(401);
    $this->getJson('/api/expenses')->assertStatus(401);
    $this->getJson('/api/levels/fake-id')->assertStatus(401);
    $this->postJson('/api/ai-agent/kill-switch/global', ['killed' => true])->assertStatus(401);
});

test('school 1 admin and school 2 admin are strictly isolated across schools, departments, ai-agent, kill-switch, and X-School-Id', function () {
    $this->seed(DemoDataSeeder::class);

    $school1 = School::where('slug', 'niro-complex')->firstOrFail();
    $school2 = School::where('slug', 'atlas-stem')->firstOrFail();

    $school1Admin = User::where('email', 'admin.niro@niro.test')->firstOrFail();
    $school2Admin = User::where('email', 'admin.atlas@niro.test')->firstOrFail();

    // School 1 Admin checks
    Passport::actingAs($school1Admin, [], 'api');

    // Can access own school
    $this->withHeaders(['X-School-Id' => $school1->id])
        ->getJson("/api/schools/{$school1->id}")
        ->assertOk()
        ->assertJsonPath('slug', 'niro-complex');

    $this->withHeaders(['X-School-Id' => $school1->id])
        ->getJson('/api/schools?perPage=all')
        ->assertOk()
        ->assertJsonFragment(['slug' => 'niro-complex'])
        ->assertJsonMissing(['slug' => 'atlas-stem']);

    // Cross-tenant access to School 2 MUST return 403
    $this->getJson("/api/schools/{$school2->id}")->assertStatus(403);
    $this->putJson("/api/schools/{$school2->id}", ['name' => 'Hijacked'])->assertStatus(403);
    $this->getJson("/api/schools/{$school2->id}/departments")->assertStatus(403);
    $this->postJson("/api/schools/{$school2->id}/departments", ['name' => 'Rogue Dept', 'type' => 'academy'])->assertStatus(403);
    $this->getJson("/api/schools/{$school2->id}/ai-agent")->assertStatus(403);
    $this->putJson("/api/schools/{$school2->id}/ai-agent", ['name' => 'Hijacked Bot'])->assertStatus(403);
    $this->postJson("/api/schools/{$school2->id}/ai-agent/kill-switch", ['killed' => true])->assertStatus(403);
    $this->postJson('/api/ai-agent/kill-switch/global', ['killed' => true])->assertStatus(403);

    // Passing X-School-Id for School 2 on domain & bootstrap endpoints MUST return 403
    $this->withHeaders(['X-School-Id' => $school2->id])
        ->getJson("/api/schools/{$school2->id}")
        ->assertStatus(403);
    $this->withHeaders(['X-School-Id' => $school2->id])
        ->getJson('/api/groups')
        ->assertStatus(403);
    $this->withHeaders(['X-School-Id' => $school2->id])
        ->getJson('/api/students')
        ->assertStatus(403);
    $this->withHeaders(['X-School-Id' => $school2->id])
        ->getJson('/api/bootstrap')
        ->assertStatus(403);

    // School 2 Admin checks (mirror isolation)
    Passport::actingAs($school2Admin, [], 'api');

    $this->withHeaders(['X-School-Id' => $school2->id])
        ->getJson("/api/schools/{$school2->id}")
        ->assertOk()
        ->assertJsonPath('slug', 'atlas-stem');

    $this->getJson("/api/schools/{$school1->id}")->assertStatus(403);
    $this->getJson("/api/schools/{$school1->id}/departments")->assertStatus(403);
    $this->getJson("/api/schools/{$school1->id}/ai-agent")->assertStatus(403);
    $this->postJson("/api/schools/{$school1->id}/ai-agent/kill-switch", ['killed' => true])->assertStatus(403);
    $this->postJson('/api/ai-agent/kill-switch/global', ['killed' => true])->assertStatus(403);
    $this->withHeaders(['X-School-Id' => $school1->id])
        ->getJson('/api/groups')
        ->assertStatus(403);
});

test('employee permission boundaries and student/parent privilege escalation are enforced with 403', function () {
    $this->seed(DemoDataSeeder::class);

    $school1 = School::where('slug', 'niro-complex')->firstOrFail();
    $school2 = School::where('slug', 'atlas-stem')->firstOrFail();

    $sarah = User::where('email', 'sarah.manager@niro.test')->firstOrFail();
    $karim = User::where('email', 'karim.coordinator@niro.test')->firstOrFail();
    $student = User::where('email', 'lina.student@niro.test')->firstOrFail();
    $parent = User::where('email', 'mourad.parent@niro.test')->firstOrFail();

    // Sarah has financials & statistics -> allowed on school 1
    Passport::actingAs($sarah, [], 'api');
    $this->withHeaders(['X-School-Id' => $school1->id])
        ->getJson('/api/statistics/overview')
        ->assertOk();
    $this->withHeaders(['X-School-Id' => $school1->id])
        ->getJson('/api/expenses')
        ->assertOk();

    // Sarah is a regular employee (not school owner/admin) -> cannot manage school structure or kill-switches
    $this->postJson("/api/schools/{$school1->id}/departments", ['name' => 'Unauthorized', 'type' => 'academy'])
        ->assertStatus(403);
    $this->postJson("/api/schools/{$school1->id}/ai-agent/kill-switch", ['killed' => true])
        ->assertStatus(403);
    $this->postJson('/api/ai-agent/kill-switch/global', ['killed' => true])
        ->assertStatus(403);

    // Karim lacks financials & statistics permissions -> forbidden on financial endpoints, allowed on academic endpoints
    Passport::actingAs($karim, [], 'api');
    $this->withHeaders(['X-School-Id' => $school1->id])
        ->getJson('/api/statistics/overview')
        ->assertStatus(403);
    $this->withHeaders(['X-School-Id' => $school1->id])
        ->getJson('/api/statistics/dashboard')
        ->assertStatus(403);
    $this->withHeaders(['X-School-Id' => $school1->id])
        ->postJson('/api/expenses', [
            'total' => 500,
            'type' => 'supplies',
            'date' => '2026-12-13',
            'description' => 'Forbidden expense',
        ])
        ->assertStatus(403);
    $this->withHeaders(['X-School-Id' => $school1->id])
        ->getJson('/api/groups')
        ->assertOk();

    // Student privilege boundaries
    Passport::actingAs($student, [], 'api');
    $this->postJson('/api/schools', ['name' => 'Student Rogue School'])
        ->assertStatus(403);
    $this->postJson('/api/ai-agent/kill-switch/global', ['killed' => true])
        ->assertStatus(403);
    $this->postJson("/api/schools/{$school1->id}/ai-agent/kill-switch", ['killed' => true])
        ->assertStatus(403);
    $this->postJson('/api/levels', ['education' => 'High School', 'year' => 9])
        ->assertStatus(403);
    $this->getJson('/api/statistics/overview')
        ->assertStatus(403);
    $this->postJson('/api/expenses', [
        'total' => 100,
        'type' => 'test',
        'date' => '2026-12-13',
        'description' => 'test',
    ])->assertStatus(403);
    $this->withHeaders(['X-School-Id' => $school2->id])
        ->getJson('/api/user/groups')
        ->assertStatus(403);

    // Parent privilege boundaries
    Passport::actingAs($parent, [], 'api');
    $this->postJson('/api/schools', ['name' => 'Parent Rogue School'])
        ->assertStatus(403);
    $this->postJson('/api/ai-agent/kill-switch/global', ['killed' => true])
        ->assertStatus(403);
    $this->postJson("/api/schools/{$school1->id}/departments", ['name' => 'Rogue Dept', 'type' => 'academy'])
        ->assertStatus(403);
    $this->getJson('/api/statistics/dashboard')
        ->assertStatus(403);
    $this->deleteJson("/api/users/{$student->id}")
        ->assertStatus(403);
});
