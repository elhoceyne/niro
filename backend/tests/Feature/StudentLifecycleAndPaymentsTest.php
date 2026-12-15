<?php

use App\Models\Checkout;
use App\Models\Group;
use App\Models\Level;
use App\Models\Presence;
use App\Models\School;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\User;
use Database\Seeders\DemoDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

test('student registration gates unactivated enrollment (422), activates, enrolls, pays across modes, and stops with settlement', function () {
    $this->seed(DemoDataSeeder::class);

    $school1 = School::where('slug', 'niro-complex')->firstOrFail();
    $school1Admin = User::where('email', 'admin.niro@niro.test')->firstOrFail();
    $dept1 = $school1->departments()->orderBy('sort_order')->firstOrFail();

    Passport::actingAs($school1Admin, [], 'api');
    $headers = [
        'X-School-Id' => $school1->id,
        'X-Department-Id' => $dept1->id,
    ];

    $level = Level::withoutGlobalScope('tenant')->where('school_id', $school1->id)->firstOrFail();
    $teacher = Teacher::whereHas('user', fn ($q) => $q->where('school_id', $school1->id))->firstOrFail();

    // Create a clean group for deterministic math (4000 DZD / 4 sessions = 1000 DZD/session)
    $groupRes = $this->withHeaders($headers)
        ->postJson('/api/groups', [
            'name' => 'Lifecycle Group',
            'teacher_id' => $teacher->id,
            'level_id' => $level->id,
            'type' => 'normal',
            'module' => 'mathematics',
            'capacity' => 20,
            'nb_session' => 4,
            'price_per_month' => 4000,
            'teacher_cut_type' => 'percentage',
            'percentage' => 60,
        ])
        ->assertOk();
    $groupId = $groupRes->json('id');

    // 1. Create Student via /api/users (starts unactivated)
    $studentEmail = 'student.' . Str::lower(Str::random(6)) . '@niro.test';
    $studentRes = $this->withHeaders($headers)
        ->postJson('/api/users', [
            'role' => 'student',
            'firstname' => 'Meriem',
            'lastname' => 'Boudiaf',
            'email' => $studentEmail,
            'birthdate' => '2009-03-11',
            'birthplace' => 'Algiers',
            'address' => 'Hydra',
            'gender' => 'female',
            'phone_numbers' => ['0555332211'],
            'level_id' => $level->id,
        ])
        ->assertOk();

    $studentId = $studentRes->json('id');
    $studentUserId = $studentRes->json('user_id');
    expect($studentId)->not->toBeNull()
        ->and($studentRes->json('user.email_verified_at'))->toBeNull();

    // 2. Pre-activation enrollment gate returns 422
    $enrollPayload = [
        'groups' => [
            [
                'id' => $groupId,
                'nb_session' => 4,
                'rest_session' => 4,
                'price_per_month' => 4000,
                'current_month' => 1,
                'current_nb_session' => 1,
                'percentage' => 60,
                'discount' => 0,
            ],
        ],
    ];

    $this->withHeaders($headers)
        ->postJson("/api/students/{$studentId}/groups", $enrollPayload)
        ->assertStatus(422);

    // 3. Activate student -> email_verified_at populated
    $this->withHeaders($headers)
        ->postJson("/api/students/{$studentId}/activate")
        ->assertOk()
        ->assertJsonPath('is_active', true);

    expect(User::findOrFail($studentUserId)->email_verified_at)->not->toBeNull();

    // 4. Enroll student post-activation -> succeeds + creates pending checkout
    $this->withHeaders($headers)
        ->postJson("/api/students/{$studentId}/groups", $enrollPayload)
        ->assertOk();

    $pendingCheckout = Checkout::withoutGlobalScope('tenant')
        ->where('student_id', $studentId)
        ->where('group_id', $groupId)
        ->firstOrFail();
    expect((float) $pendingCheckout->price)->toBe(4000.0);

    // 5. Partial settle_existing payment (1500 DZD cash) + by_sessions (2 sessions = 2000 DZD)
    $this->withHeaders($headers)
        ->postJson('/api/checkouts/pay-group', [
            'student_id' => $studentId,
            'group_id' => $groupId,
            'mode' => 'settle_existing',
            'checkout_id' => $pendingCheckout->id,
            'amount' => 1500,
            'payment_method' => 'cash',
            'discount' => 0,
            'discount_bearer' => 'both',
            'exclusion_status' => 'none',
        ])
        ->assertOk()
        ->assertJsonStructure(['receipt', 'checkout']);

        $this->withHeaders($headers)
        ->postJson('/api/checkouts/pay-group', [
            'student_id' => $studentId,
            'group_id' => $groupId,
            'mode' => 'by_sessions',
            'sessions_count' => 2,
            'amount' => 2000,
            'payment_method' => 'cash',
        ])
        ->assertCreated();

    // 6. Stop group subscription with waive_all (teacher bearer)
    $this->withHeaders($headers)
        ->postJson("/api/principal-desk/students/{$studentId}/groups/{$groupId}/stop", [
            'stop_settlement_mode' => 'waive_all',
            'discount_bearer' => 'teacher',
            'discount_reason' => 'Moved away mid-month',
        ])
        ->assertOk();

    $pivot = DB::table('group_student')
        ->where('student_id', $studentId)
        ->where('group_id', $groupId)
        ->first();
    expect($pivot->status)->toBe('stopped')
        ->and((float) $pivot->debt)->toBe(0.0);
});

test('attendance tracks recovery vs paid sessions, makeup absences in another group, and triggers 2-absence alert without auto-stopping', function () {
    $this->seed(DemoDataSeeder::class);

    $school1 = School::where('slug', 'niro-complex')->firstOrFail();
    $school1Admin = User::where('email', 'admin.niro@niro.test')->firstOrFail();
    $dept1 = $school1->departments()->orderBy('sort_order')->firstOrFail();

    Passport::actingAs($school1Admin, [], 'api');
    $headers = [
        'X-School-Id' => $school1->id,
        'X-Department-Id' => $dept1->id,
    ];

    $group = Group::withoutGlobalScope('tenant')->where('school_id', $school1->id)->firstOrFail();
    $otherGroup = Group::withoutGlobalScope('tenant')
        ->where('school_id', $school1->id)
        ->where('id', '!=', $group->id)
        ->firstOrFail();
    $level = Level::withoutGlobalScope('tenant')->where('school_id', $school1->id)->firstOrFail();
    $freshStudentUser = User::create([
        'role' => 'student',
        'firstname' => 'Sami',
        'lastname' => 'Attendee',
        'email' => 'sami.' . Str::lower(Str::random(6)) . '@niro.test',
        'birthdate' => '2009-01-01',
        'birthplace' => 'Algiers',
        'address' => 'Algiers',
        'gender' => 'male',
        'school_id' => $school1->id,
        'department_id' => $dept1->id,
        'password' => \Illuminate\Support\Facades\Hash::make('secret123'),
    ]);
    $freshStudentUser->forceFill(['email_verified_at' => now()])->save();
    $student = new Student();
    $student->user_id = $freshStudentUser->id;
    $student->level_id = $level->id;
    $student->save();

    $group->students()->syncWithoutDetaching([
        $student->id => [
            'status' => 'active',
            'nb_session' => 4,
            'first_session' => 1,
            'first_month' => 1,
            'debt' => 0,
        ],
    ]);

    // Mark any pre-existing seeded presences for this group ended so only our test presences run
    Presence::where('group_id', $group->id)->update(['status' => 'ended']);

    // 1. Create two started past absences, then end them via /api/attendance/presences -> creates absence_alert without auto-stopping
    foreach ([1, 2] as $offset) {
        $absPresence = Presence::create([
            'group_id' => $group->id,
            'starts_at' => now()->subDays($offset + 2)->subHour(),
            'ends_at' => now()->subDays($offset + 2),
            'status' => 'started',
            'session_category' => 'paid',
        ]);
        $absPresence->students()->syncWithoutDetaching([
            $student->id => ['status' => 'absent', 'type' => 'normal', 'notes' => 'Missed class'],
        ]);
    }

    $this->withHeaders($headers)
        ->getJson('/api/attendance/presences')
        ->assertOk();

    $pivotAfterAbsences = DB::table('group_student')
        ->where('group_id', $group->id)
        ->where('student_id', $student->id)
        ->first();
    expect($pivotAfterAbsences->status)->toBe('active')
        ->and(\App\Models\Notification::where('user_id', $student->user_id)->where('type', 'absence_alert')->exists())->toBeTrue();

    // 2. Recovery session in past -> /api/attendance/presences ends it WITHOUT decrementing student nb_session
    $beforeRecoverySessions = (int) $pivotAfterAbsences->nb_session;
    $recoveryPresence = Presence::create([
        'group_id' => $group->id,
        'starts_at' => now()->subHours(3),
        'ends_at' => now()->subHour(),
        'status' => 'started',
        'session_category' => 'recovery_teacher_absence',
        'type' => 'normal',
    ]);

    $this->withHeaders($headers)
        ->getJson('/api/attendance/presences')
        ->assertOk();

    $pivotAfterRecovery = DB::table('group_student')
        ->where('group_id', $group->id)
        ->where('student_id', $student->id)
        ->first();
    expect($pivotAfterRecovery->status)->toBe('active')
        ->and((int) $pivotAfterRecovery->nb_session)->toBe($beforeRecoverySessions)
        ->and($recoveryPresence->fresh()->status)->toBe('ended');

    // 3. Mark makeup_absence in otherGroup -> appends makeup note onto missed session
    $makeupPresence = Presence::create([
        'group_id' => $otherGroup->id,
        'starts_at' => now()->addHour(),
        'ends_at' => now()->addHours(2),
        'status' => 'started',
        'session_category' => 'paid',
    ]);

    $this->withHeaders($headers)
        ->postJson('/api/attendance/mark/presence', [
            'presence' => $makeupPresence->id,
            'student' => $student->id,
            'attendance_mode' => 'makeup_absence',
            'source_group_id' => $group->id,
            'notes' => 'Catching up physics session',
        ])
        ->assertOk();

    $updatedAbsenceNote = DB::table('presence_student')
        ->join('presences', 'presences.id', '=', 'presence_student.presence_id')
        ->where('presence_student.student_id', $student->id)
        ->where('presences.group_id', $group->id)
        ->where('presence_student.status', 'absent')
        ->orderByDesc('presences.starts_at')
        ->value('presence_student.notes');
    expect((string) $updatedAbsenceNote)->toContain('Makeup attended in');

    $stillActivePivot = DB::table('group_student')
        ->where('group_id', $group->id)
        ->where('student_id', $student->id)
        ->first();
    expect($stillActivePivot->status)->toBe('active');
});
