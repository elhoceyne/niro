<?php

use App\Models\Product;
use App\Models\School;
use App\Models\SchoolAiAgent;
use App\Models\User;
use App\Services\AiAgent\AiKillSwitchException;
use App\Services\AiAgent\GeminiClient;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

function makeKillSwitchUser(string $role = 'admin'): User
{
    $user = User::create([
        'firstname' => ucfirst($role),
        'lastname' => 'User',
        'birthplace' => 'Algiers',
        'birthdate' => '1992-01-01',
        'gender' => 'male',
        'email' => uniqid($role . '_') . '@niro.edu',
        'password' => Hash::make('password123'),
        'role' => $role,
    ]);
    $user->email_verified_at = now();
    $user->save();

    return $user;
}

test('global kill switch blocks all schools, public config, and direct gemini client calls', function () {
    config()->set('services.gemini.api_key', 'test-gemini-key');
    Http::fake();

    $admin = makeKillSwitchUser('admin');
    Passport::actingAs($admin, [], 'api');

    $school = School::create(['name' => 'Global Test School', 'slug' => 'global-test', 'owner_id' => $admin->id]);

    $this->postJson('/api/ai-agent/kill-switch/global', [
        'killed' => true,
        'reason' => 'Invoice spike protection',
    ])
        ->assertOk()
        ->assertJsonPath('global.killed', true);

    // Public config reports disabled & kill_switched
    $this->getJson('/api/public/schools/global-test/ai-agent')
        ->assertOk()
        ->assertJsonPath('enabled', false)
        ->assertJsonPath('kill_switched', true);

    // Public chat blocked before Stage 1/2/3 with 0 Gemini calls
    $this->postJson('/api/public/schools/global-test/ai-agent/chat', [
        'message' => 'What departments do you have?',
    ])
        ->assertOk()
        ->assertJsonPath('routing.decision', 'blocked_global_kill_switch')
        ->assertJsonPath('routing.total_tokens', 0);

    // Direct GeminiClient call throws AiKillSwitchException
    expect(fn () => app(GeminiClient::class)->generate('sys', [['role' => 'user', 'parts' => [['text' => 'hi']]]]))
        ->toThrow(AiKillSwitchException::class);

    Http::assertNothingSent();

    // Lift global kill switch
    $this->postJson('/api/ai-agent/kill-switch/global', ['killed' => false])
        ->assertOk()
        ->assertJsonPath('global.killed', false);

    $this->getJson('/api/public/schools/global-test/ai-agent')
        ->assertOk()
        ->assertJsonPath('enabled', true)
        ->assertJsonPath('kill_switched', false);
});

test('environment kill switch blocks requests even when database switches are off', function () {
    config()->set('services.gemini.kill_switch', true);
    Http::fake();

    $admin = makeKillSwitchUser('admin');
    School::create(['name' => 'Env Guard School', 'slug' => 'env-guard', 'owner_id' => $admin->id]);

    $this->postJson('/api/public/schools/env-guard/ai-agent/chat', [
        'message' => 'Hello',
    ])
        ->assertOk()
        ->assertJsonPath('routing.decision', 'blocked_global_kill_switch')
        ->assertJsonPath('routing.total_tokens', 0);

    Http::assertNothingSent();
});

test('non-admin user is forbidden from toggling global kill switch', function () {
    $staff = makeKillSwitchUser('employee');
    Passport::actingAs($staff, [], 'api');

    $this->postJson('/api/ai-agent/kill-switch/global', ['killed' => true])
        ->assertStatus(403);
});

test('per-school kill switch halts only target school while other schools continue operating', function () {
    config()->set('services.gemini.api_key', 'test-gemini-key');

    Http::fake([
        '*generativelanguage.googleapis.com*' => Http::response([
            'candidates' => [
                ['content' => ['parts' => [['text' => 'School B library has Calculus 101.']]]],
            ],
            'usageMetadata' => ['promptTokenCount' => 50, 'candidatesTokenCount' => 12, 'totalTokenCount' => 62],
        ], 200),
    ]);

    $admin = makeKillSwitchUser('admin');
    Passport::actingAs($admin, [], 'api');

    $schoolA = School::create(['name' => 'School A', 'slug' => 'school-a', 'owner_id' => $admin->id]);
    $schoolB = School::create(['name' => 'School B', 'slug' => 'school-b', 'owner_id' => $admin->id]);
    Product::create([
        'school_id' => $schoolB->id,
        'name' => 'Calculus 101',
        'price' => 1000,
        'purchase_price' => 600,
        'qte' => 10,
        'level' => '3AS',
    ]);

    // Kill School A
    $this->postJson("/api/schools/{$schoolA->id}/ai-agent/kill-switch", [
        'killed' => true,
        'reason' => 'School A pause',
    ])
        ->assertOk()
        ->assertJsonPath('school.killed', true);

    // School A blocked at 0 tokens
    $this->postJson('/api/public/schools/school-a/ai-agent/chat', [
        'message' => 'What books are in the library?',
    ])
        ->assertOk()
        ->assertJsonPath('routing.decision', 'blocked_school_kill_switch')
        ->assertJsonPath('routing.total_tokens', 0);

    // School B unaffected
    $this->postJson('/api/public/schools/school-b/ai-agent/chat', [
        'message' => 'What books are in the library?',
    ])
        ->assertOk()
        ->assertJsonPath('routing.decision', 'routed_answer')
        ->assertJsonPath('routing.total_tokens', 62);

    Http::assertSentCount(1);
});

test('per-user kill switch and daily request cap block abusive user while other users proceed', function () {
    config()->set('services.gemini.api_key', 'test-gemini-key');

    Http::fake([
        '*generativelanguage.googleapis.com*' => Http::response([
            'candidates' => [
                ['content' => ['parts' => [['text' => 'Here is the library info.']]]],
            ],
            'usageMetadata' => ['promptTokenCount' => 40, 'candidatesTokenCount' => 10, 'totalTokenCount' => 50],
        ], 200),
    ]);

    $admin = makeKillSwitchUser('admin');
    Passport::actingAs($admin, [], 'api');

    $school = School::create(['name' => 'Cap Campus', 'slug' => 'cap-campus', 'owner_id' => $admin->id]);
    SchoolAiAgent::create([
        'school_id' => $school->id,
        'enabled' => true,
        'per_user_daily_request_limit' => 2,
        'per_user_daily_token_limit' => 5000,
    ]);

    // Block visitor-spam manually
    $killRes = $this->postJson("/api/schools/{$school->id}/ai-agent/kill-switch/users", [
        'target_id' => 'visitor-spam',
        'killed' => true,
        'reason' => 'Manual abuse stop',
    ])->assertOk();

    $switchId = $killRes->json('switch.id');

    $student1 = makeKillSwitchUser('student');
    $student2 = makeKillSwitchUser('student');

    // Blocked visitor is rejected at 0 tokens
    $this->postJson('/api/public/schools/cap-campus/ai-agent/chat', [
        'message' => 'Hello',
        'visitor_key' => 'visitor-spam',
    ])
        ->assertOk()
        ->assertJsonPath('routing.decision', 'blocked_user_kill_switch');

    // Student 1 works for 2 requests, then hits per_user_daily_request_limit = 2 on the 3rd
    Passport::actingAs($student1, [], 'api');
    $this->postJson('/api/public/schools/cap-campus/ai-agent/chat', [
        'message' => 'Do you have books in the library?',
        'visitor_key' => 'visitor-s1',
    ])->assertOk()->assertJsonPath('routing.decision', 'routed_answer');

    $this->postJson('/api/public/schools/cap-campus/ai-agent/chat', [
        'message' => 'Do you have workshops or dawarat?',
        'visitor_key' => 'visitor-s1',
    ])->assertOk()->assertJsonPath('routing.decision', 'routed_answer');

    // 3rd request for Student 1 blocked automatically at 0 tokens
    $this->postJson('/api/public/schools/cap-campus/ai-agent/chat', [
        'message' => 'What teachers work here?',
        'visitor_key' => 'visitor-s1',
    ])
        ->assertOk()
        ->assertJsonPath('routing.decision', 'blocked_user_kill_switch')
        ->assertJsonPath('routing.total_tokens', 0);

    // Student 2 in the same school still proceeds normally
    Passport::actingAs($student2, [], 'api');
    $this->postJson('/api/public/schools/cap-campus/ai-agent/chat', [
        'message' => 'What academic programs do you offer for high school?',
        'visitor_key' => 'visitor-s2',
    ])->assertOk()->assertJsonPath('routing.decision', 'routed_answer');

    Http::assertSentCount(3);

    // Dashboard status includes blocked user and top consumers today
    Passport::actingAs($admin, [], 'api');
    $this->getJson("/api/ai-agent/kill-switch?school_id={$school->id}")
        ->assertOk()
        ->assertJsonStructure(['global', 'school', 'blocked_users', 'top_consumers_today'])
        ->assertJsonFragment(['consumer_id' => (string) $student1->id]);

    // Lift user switch
    $this->deleteJson("/api/schools/{$school->id}/ai-agent/kill-switch/users/{$switchId}")
        ->assertOk();
});
