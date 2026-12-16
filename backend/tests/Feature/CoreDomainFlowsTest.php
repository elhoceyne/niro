<?php

use App\Models\Contact;
use App\Models\Exam;
use App\Models\FeeInscription;
use App\Models\Group;
use App\Models\Level;
use App\Models\Presence;
use App\Models\Product;
use App\Models\School;
use App\Models\Session as ScheduleSession;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\Teacher;
use App\Models\Ticket;
use App\Models\User;
use App\Models\Wallet;
use Database\Seeders\DemoDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

test('public contacts CRUD handles validation, creation with name, show, update, delete, and 404', function () {
    $this->postJson('/api/contacts', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['name', 'email', 'phone_number', 'message']);

    $created = $this->postJson('/api/contacts', [
        'name' => 'Amina Khelifi',
        'email' => 'amina.contact@example.com',
        'phone_number' => '+213555001122',
        'message' => 'Interested in BAC Math classes.',
    ])
        ->assertCreated()
        ->assertJsonPath('name', 'Amina Khelifi')
        ->assertJsonPath('email', 'amina.contact@example.com');

    $contactId = $created->json('id');
    expect(Contact::find($contactId))->not->toBeNull();

    $this->getJson('/api/contacts')
        ->assertOk()
        ->assertJsonFragment(['id' => $contactId]);

    $this->getJson("/api/contacts/{$contactId}")
        ->assertOk()
        ->assertJsonPath('name', 'Amina Khelifi');

    $this->putJson("/api/contacts/{$contactId}", [
        'name' => 'Amina Updated',
        'email' => 'amina.updated@example.com',
        'phone_number' => '+213555009988',
        'message' => 'Updated inquiry message.',
    ])
        ->assertOk()
        ->assertJsonPath('name', 'Amina Updated');

    $this->deleteJson("/api/contacts/{$contactId}")
        ->assertStatus(204);

    $this->getJson("/api/contacts/{$contactId}")
        ->assertNotFound();
});

test('public guest-ticket and guest-order persist users, tickets, and wallets and validate bad payloads', function () {
    Mail::fake();
    $this->seed(DemoDataSeeder::class);

    $level = Level::withoutTenantScope()->firstOrFail();
    $dawarat = Group::withoutTenantScope()->where('type', 'dawarat')->firstOrFail();

    $this->postJson('/api/guest-ticket', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['firstname', 'lastname', 'phone_numbers', 'gender', 'email', 'level_id', 'dawarat_id']);

    $ticketRes = $this->postJson('/api/guest-ticket', [
        'firstname' => 'Khaled',
        'lastname' => 'Mansour',
        'birthplace' => 'Algiers',
        'birthdate' => '2006-05-10',
        'phone_numbers' => ['+213551234567'],
        'gender' => 'male',
        'email' => 'khaled.guest.ticket@example.com',
        'level_id' => $level->id,
        'dawarat_id' => $dawarat->id,
    ])
        ->assertCreated()
        ->assertJsonPath('data.dawarat_id', $dawarat->id);

    $ticketId = $ticketRes->json('data.id');
    $ticket = Ticket::withoutTenantScope()->findOrFail($ticketId);
    expect((int) $ticket->price)->toBe((int) $dawarat->price_per_month);
    expect($ticket->school_id)->toBe($dawarat->school_id);

    $guestUser = User::where('email', 'khaled.guest.ticket@example.com')->firstOrFail();
    $wallet = Wallet::where('user_id', $guestUser->id)->firstOrFail();
    expect((int) $wallet->balance)->toBe(-((int) $dawarat->price_per_month));

    $this->postJson('/api/guest-order', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['firstname', 'lastname', 'address', 'birthdate', 'birthplace', 'phone_numbers', 'gender', 'email']);

    $this->postJson('/api/guest-order', [
        'firstname' => 'Nour',
        'lastname' => 'Boudiaf',
        'address' => 'Hydra, Algiers',
        'birthdate' => '2001-03-14',
        'birthplace' => 'Blida',
        'role' => 'client',
        'phone_numbers' => ['+213558889900'],
        'gender' => 'female',
        'email' => 'nour.guest.order@example.com',
    ])
        ->assertCreated()
        ->assertJsonPath('email', 'nour.guest.order@example.com')
        ->assertJsonPath('role', 'client');
});

test('public catalog endpoints return schools cleanly and isolate teachers, groups, dawarat, and products per school', function () {
    $this->seed(DemoDataSeeder::class);

    $this->getJson('/api/public/schools?perPage=all')
        ->assertOk()
        ->assertJsonFragment(['slug' => 'niro-complex'])
        ->assertJsonFragment(['slug' => 'atlas-stem']);

    $this->getJson('/api/public/schools/niro-complex')
        ->assertOk()
        ->assertJsonPath('slug', 'niro-complex')
        ->assertJsonStructure(['id', 'name', 'slug', 'departments', 'counts']);

    $this->getJson('/api/public/schools/non-existent-slug')
        ->assertNotFound();

    // Without a tenant school header/slug, Niro SaaS itself exposes zero teachers/groups/dawarat/products.
    $this->getJson('/api/teachers/all-details')
        ->assertOk()
        ->assertJsonCount(0, 'data');

    $this->getJson('/api/groups/all-details')
        ->assertOk()
        ->assertJsonCount(0, 'data');

    $this->getJson('/api/dawarat/all-details')
        ->assertOk()
        ->assertJsonCount(0, 'data');

    $this->getJson('/api/products')
        ->assertOk()
        ->assertJsonCount(0, 'data');

    // With X-School-Slug, the subscribing school's own catalog is returned.
    $schoolHeaders = ['X-School-Slug' => 'niro-complex'];

    $this->withHeaders($schoolHeaders)
        ->getJson('/api/teachers/all-details')
        ->assertOk()
        ->assertJsonStructure(['data']);

    $this->withHeaders($schoolHeaders)
        ->getJson('/api/groups/all-details')
        ->assertOk()
        ->assertJsonStructure(['data']);

    $this->withHeaders($schoolHeaders)
        ->getJson('/api/dawarat/all-details')
        ->assertOk()
        ->assertJsonStructure(['data']);

    $school = School::where('slug', 'niro-complex')->firstOrFail();
    $product = Product::withoutTenantScope()->where('school_id', $school->id)->firstOrFail();
    $this->withHeaders($schoolHeaders)
        ->getJson('/api/products')
        ->assertOk()
        ->assertJsonFragment(['name' => $product->name]);

    $this->withHeaders($schoolHeaders)
        ->getJson("/api/products/{$product->id}")
        ->assertOk()
        ->assertJsonPath('id', $product->id);
});

test('UserController show with include=full and /api/user/* portals work for student, teacher, supervisor, and parent', function () {
    $this->seed(DemoDataSeeder::class);

    $studentUser = User::where('email', 'lina.student@niro.test')->firstOrFail();
    $teacherUser = User::where('email', 'amine.mansouri@niro.test')->firstOrFail();
    $parentUser = User::where('email', 'mourad.parent@niro.test')->firstOrFail();

    // Create a user with explicit 'supervisor' role and linked child to test both 'supervisor' and 'parent' roles
    $supervisorUser = User::create([
        'firstname' => 'Leila',
        'lastname' => 'Supervisor',
        'birthplace' => 'Algiers',
        'birthdate' => '1980-02-10',
        'gender' => 'female',
        'email' => 'leila.supervisor@niro.test',
        'password' => 'demo1234',
        'role' => 'supervisor',
        'school_id' => $parentUser->school_id,
    ]);
    $supervisorUser->email_verified_at = now();
    $supervisorUser->save();
    $supervisor = $supervisorUser->supervisor()->save(new Supervisor());
    $childStudent = Student::firstOrFail();
    $childStudent->forceFill(['supervisor_id' => $supervisor->id])->save();

    // Update one presence to 'ended' to confirm presences.status query & nested group presences
    $endedPresence = Presence::firstOrFail();
    $endedPresence->update(['status' => 'ended']);

    // Student include=full & /api/user/* endpoints
    Passport::actingAs($studentUser, [], 'api');
    $studentRes = $this->getJson("/api/users/{$studentUser->id}?include=full")
        ->assertOk()
        ->assertJsonPath('id', $studentUser->id)
        ->assertJsonStructure([
            'wallet',
            'transactions',
            'student' => ['groups', 'level', 'checkouts', 'fee_inscription', 'presences'],
        ]);

    expect($studentRes->json('student.presences'))->toBeArray();

    $this->getJson('/api/user/checkouts')->assertOk();
    $this->getJson('/api/user/exams')->assertOk();
    $this->getJson('/api/user/groups')->assertOk();
    $this->getJson('/api/user/receipts')->assertOk();
    $this->getJson('/api/user/sessions')->assertOk();

    // Teacher include=full & /api/user/* endpoints
    Passport::actingAs($teacherUser, [], 'api');
    $this->getJson("/api/users/{$teacherUser->id}?include=full")
        ->assertOk()
        ->assertJsonPath('id', $teacherUser->id)
        ->assertJsonStructure(['teacher' => ['groups']]);

    $this->getJson('/api/user/students')->assertOk();
    $this->getJson('/api/user/exams')->assertOk();
    $this->getJson('/api/user/groups')->assertOk();
    $this->getJson('/api/user/sessions')->assertOk();

    // Parent include=full & /api/user/students
    Passport::actingAs($parentUser, [], 'api');
    $parentRes = $this->getJson("/api/users/{$parentUser->id}?include=full")
        ->assertOk()
        ->assertJsonStructure(['supervisor' => ['students']]);
    expect(count($parentRes->json('supervisor.students')))->toBeGreaterThanOrEqual(1);
    $this->getJson('/api/user/students')->assertOk();

    // Supervisor role include=full & /api/user/students
    Passport::actingAs($supervisorUser, [], 'api');
    $supRes = $this->getJson("/api/users/{$supervisorUser->id}?include=full")
        ->assertOk()
        ->assertJsonStructure(['supervisor' => ['students']]);
    expect($supRes->json('supervisor.students.0.id'))->toBe($childStudent->id);
    $this->getJson('/api/user/students')
        ->assertOk()
        ->assertJsonFragment(['id' => $childStudent->id]);
});

test('academic CRUD flows cover levels, groups enrollment/sessions, attendance sheets, and exams lifecycle', function () {
    $this->seed(DemoDataSeeder::class);

    $admin = User::where('email', 'admin@admin.com')->firstOrFail();
    $school1 = School::where('slug', 'niro-complex')->firstOrFail();
    $teacher = Teacher::firstOrFail();
    $studentUser = User::where('email', 'lina.student@niro.test')->firstOrFail();
    $student = $studentUser->student;

    Passport::actingAs($admin, [], 'api');
    $headers = ['X-School-Id' => $school1->id];

    // 1. Levels CRUD + 422 + 404
    $this->withHeaders($headers)->postJson('/api/levels', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['education', 'year']);

    $this->withHeaders($headers)->postJson('/api/levels', [
        'education' => 'University',
        'year' => 2,
        'specialty' => 'Computer Science',
    ])->assertOk();

    $createdLevel = Level::where('education', 'University')->where('year', 2)->firstOrFail();

    $this->withHeaders($headers)->getJson("/api/levels/{$createdLevel->id}")
        ->assertOk()
        ->assertJsonPath('education', 'University');

    $this->withHeaders($headers)->putJson("/api/levels/{$createdLevel->id}", [
        'education' => 'University',
        'year' => 3,
        'specialty' => 'AI Systems',
    ])->assertOk();

    expect($createdLevel->fresh()->specialty)->toBe('AI Systems');

    $this->withHeaders($headers)->getJson('/api/levels/' . Str::uuid())
        ->assertNotFound();

    // 2. Groups create, student enrollment, and sessions
    $this->withHeaders($headers)->postJson('/api/groups', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['name', 'teacher_id', 'level_id', 'type', 'module', 'capacity', 'nb_session', 'price_per_month', 'percentage']);

    $groupRes = $this->withHeaders($headers)->postJson('/api/groups', [
        'name' => 'Algorithms Intensive Test Group',
        'teacher_id' => $teacher->id,
        'level_id' => $createdLevel->id,
        'annex' => 'school',
        'type' => 'school',
        'module' => 'Algorithms',
        'capacity' => 20,
        'nb_session' => 4,
        'price_per_month' => 4000,
        'percentage' => 70,
    ])->assertOk();

    $groupId = $groupRes->json('id');

    $this->withHeaders($headers)->postJson("/api/groups/{$groupId}/students", [
        'students' => [$student->id],
    ])->assertOk();

    $this->withHeaders($headers)->getJson("/api/groups/{$groupId}/students")
        ->assertOk()
        ->assertJsonFragment(['id' => $student->id]);

    $sessionRes = $this->withHeaders($headers)->postJson("/api/groups/{$groupId}/sessions", [
        'classroom' => 'Room Iso-334',
        'starts_at' => '2026-12-20 10:00:00',
        'ends_at' => '2026-12-20 12:00:00',
        'repeating' => 'weekly',
    ])->assertOk();

    $sessionId = $sessionRes->json('id');

    $this->withHeaders($headers)->getJson("/api/groups/{$groupId}/sessions")
        ->assertOk()
        ->assertJsonFragment(['id' => $sessionId]);

    // 3. Attendance presence sheet create + mark + remove
    $this->withHeaders($headers)->postJson('/api/attendance/presence', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['group_id', 'session_id', 'starts_at', 'ends_at']);

    $presenceRes = $this->withHeaders($headers)->postJson('/api/attendance/presence', [
        'group_id' => $groupId,
        'session_id' => $sessionId,
        'starts_at' => '2026-12-20 10:00:00',
        'ends_at' => '2026-12-20 12:00:00',
    ])->assertOk();

    $presenceId = $presenceRes->json('id');

    $this->withHeaders($headers)->postJson('/api/attendance/mark/presence', [
        'presence' => $presenceId,
        'student' => $student->id,
    ])->assertOk();

    expect(
        Presence::findOrFail($presenceId)->students()->where('student_id', $student->id)->first()->pivot->status
    )->toBe('present');

    $this->withHeaders($headers)->postJson('/api/attendance/remove/presence', [
        'presence' => $presenceId,
        'student' => $student->id,
    ])->assertOk();

    expect(
        Presence::findOrFail($presenceId)->students()->where('student_id', $student->id)->first()->pivot->status
    )->toBe('absent');

    // 4. Exams store, open, student-answers, and close
    $this->withHeaders($headers)->postJson('/api/exams', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['title', 'duration', 'nb_question', 'date', 'questions']);

    $this->withHeaders($headers)->postJson('/api/exams', [
        'title' => 'Midterm Algebra Test',
        'duration' => 45,
        'nb_question' => 1,
        'date' => '2026-12-22',
        'questions' => [
            [
                'nb_choice' => 2,
                'content' => 'What is 2 + 2?',
                'answer' => '4',
                'choices' => [
                    ['content' => '4'],
                    ['content' => '5'],
                ],
            ],
        ],
    ])->assertOk();

    $exam = Exam::where('title', 'Midterm Algebra Test')->with('questions')->firstOrFail();
    $question = $exam->questions->firstOrFail();

    $this->withHeaders($headers)->putJson("/api/exams/{$exam->id}/open")
        ->assertOk();
    expect($exam->fresh()->status)->toBe('opened');

    Passport::actingAs($studentUser, [], 'api');
    $this->withHeaders($headers)->postJson("/api/exams/{$exam->id}/student-answers", [
        'answers' => [
            [
                'question_id' => $question->id,
                'answer' => '4',
                'score' => 10,
            ],
        ],
    ])->assertOk();

    Passport::actingAs($admin, [], 'api');
    $this->withHeaders($headers)->deleteJson("/api/exams/{$exam->id}/close")
        ->assertOk();
    expect($exam->fresh()->status)->toBe('closed');

    // Delete a standalone level cleanly
    $this->withHeaders($headers)->postJson('/api/levels', [
        'education' => 'University',
        'year' => 4,
        'specialty' => 'Temporary Level',
    ])->assertOk();
    $tempLevel = Level::where('education', 'University')->where('year', 4)->firstOrFail();
    $this->withHeaders($headers)->deleteJson("/api/levels/{$tempLevel->id}")
        ->assertOk();
    $this->withHeaders($headers)->getJson("/api/levels/{$tempLevel->id}")
        ->assertNotFound();
});

test('financial flows cover wallet/add, expenses, inscription_fees, and statistics endpoints', function () {
    $this->seed(DemoDataSeeder::class);

    $admin = User::where('email', 'admin@admin.com')->firstOrFail();
    $school1 = School::where('slug', 'niro-complex')->firstOrFail();
    $student = Student::whereHas('user', fn ($q) => $q->where('email', 'adam.student@niro.test'))->firstOrFail();

    Passport::actingAs($admin, [], 'api');
    $headers = ['X-School-Id' => $school1->id];

    // Wallet add + 422
    $this->withHeaders($headers)->postJson('/api/wallet/add', ['amount' => 0])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['amount']);

    $beforeBalance = (int) $admin->wallet->balance;
    $this->withHeaders($headers)->postJson('/api/wallet/add', ['amount' => 2500])
        ->assertOk()
        ->assertJsonPath('wallet.balance', $beforeBalance + 2500);

    // Expenses CRUD + 422 + 404
    $this->withHeaders($headers)->postJson('/api/expenses', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['total', 'type', 'date', 'description']);

    $expenseRes = $this->withHeaders($headers)->postJson('/api/expenses', [
        'total' => 1500,
        'type' => 'supplies',
        'date' => '2026-12-13',
        'description' => 'Printer toner',
    ])->assertCreated();

    $expenseId = $expenseRes->json('id');
    $this->withHeaders($headers)->getJson("/api/expenses/{$expenseId}")
        ->assertOk()
        ->assertJsonPath('description', 'Printer toner');

    $this->withHeaders($headers)->getJson('/api/expenses/' . Str::uuid())
        ->assertNotFound();

    // Inscription fee create + pay
    $this->withHeaders($headers)->postJson('/api/inscription_fees', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['student_id', 'total', 'date']);

    // Delete any existing fee for adam first to test fresh creation cleanly
    FeeInscription::where('student_id', $student->id)->delete();

    $feeRes = $this->withHeaders($headers)->postJson('/api/inscription_fees', [
        'student_id' => $student->id,
        'total' => 1200,
        'date' => '2026-12-13',
    ])->assertCreated();

    expect($feeRes->json('id'))->not->toBeNull();

    $this->withHeaders($headers)->postJson('/api/inscription_fees/pay', [
        'student_id' => $student->id,
        'total' => 1200,
        'date' => '2026-12-13',
        'type' => 'cash',
    ])->assertOk();

    // Statistics overview & dashboard
    $this->withHeaders($headers)->getJson('/api/statistics/overview')
        ->assertOk()
        ->assertJsonStructure([
            'dashboard',
            'transactions',
            'checkouts',
            'students',
            'employee_registers',
            'inscription_fees',
            'expenses',
            'employees',
        ]);

    $this->withHeaders($headers)->getJson('/api/statistics/dashboard')
        ->assertOk()
        ->assertJsonStructure([
            'financials',
            'levels',
            'users',
            'students',
            'parents',
            'teachers',
            'groups',
        ]);
});

test('student group unenrolled lookup and re-enrollment handle cross-tenant admin header, null level, and missing wallet safely', function () {
    $this->seed(DemoDataSeeder::class);

    $niro = School::where('slug', 'niro-complex')->firstOrFail();
    $atlas = School::where('slug', 'atlas-stem')->firstOrFail();

    $superAdmin = User::where('email', 'admin@admin.com')->firstOrFail();
    $niroAdmin = User::where('email', 'admin.niro@niro.test')->firstOrFail();
    $mayaUser = User::where('email', 'maya.student@niro.test')->firstOrFail();
    $mayaStudent = Student::where('user_id', $mayaUser->id)->firstOrFail();

    // Create a second unenrolled group under Maya's school & level
    $atlasTeacher = Teacher::whereHas('user', fn ($q) => $q->where('school_id', $atlas->id))->firstOrFail();
    $atlasGroup = Group::create([
        'name' => 'Olympiad Robotics Lab',
        'annex' => 'school',
        'type' => 'school',
        'module' => 'Robotics',
        'capacity' => 15,
        'price_per_month' => 5000,
        'percentage' => 70,
        'nb_session' => 4,
        'current_month' => 1,
        'current_nb_session' => 1,
        'teacher_id' => $atlasTeacher->id,
        'level_id' => $mayaStudent->level_id,
        'school_id' => $atlas->id,
    ]);

    // Super Admin with Niro X-School-Id header must get 200 (never 500 on null $student->level)
    Passport::actingAs($superAdmin, [], 'api');
    $this->withHeaders(['X-School-Id' => $niro->id])
        ->getJson("/api/students/{$mayaStudent->id}/groups/unenrolled")
        ->assertOk()
        ->assertJsonFragment(['id' => $atlasGroup->id]);

    // Niro School Admin cannot access Atlas student's unenrolled groups (403)
    Passport::actingAs($niroAdmin, [], 'api');
    $this->withHeaders(['X-School-Id' => $niro->id])
        ->getJson("/api/students/{$mayaStudent->id}/groups/unenrolled")
        ->assertForbidden();

    // Student with null level_id returns 200 without crashing
    $nullLevelUser = User::create([
        'firstname' => 'NoLevel',
        'lastname' => 'Student',
        'gender' => 'male',
        'birthplace' => 'Algiers',
        'birthdate' => '2007-01-01',
        'address' => 'Algiers',
        'role' => 'student',
        'email' => 'nolevel.student@niro.test',
        'password' => bcrypt('password'),
        'school_id' => $atlas->id,
    ]);
    $nullLevelUser->forceFill(['email_verified_at' => now()])->save();
    $nullLevelStudent = new Student();
    $nullLevelStudent->user_id = $nullLevelUser->id;
    $nullLevelStudent->level_id = null;
    $nullLevelStudent->save();

    Passport::actingAs($superAdmin, [], 'api');
    $this->withHeaders(['X-School-Id' => $atlas->id])
        ->getJson("/api/students/{$nullLevelStudent->id}/groups/unenrolled")
        ->assertOk();

    // Group add succeeds even when student's wallet is missing, sets checkout school_id, and supports remove + re-enroll
    $payload = [
        'groups' => [[
            'id' => $atlasGroup->id,
            'price_per_month' => 5000,
            'nb_session' => 4,
            'rest_session' => 4,
            'discount' => 0,
            'current_month' => 1,
            'current_nb_session' => 1,
            'percentage' => 70,
        ]],
    ];

    $this->withHeaders(['X-School-Id' => $atlas->id])
        ->postJson("/api/students/{$nullLevelStudent->id}/groups", $payload)
        ->assertOk();

    $createdCheckout = \App\Models\Checkout::withoutGlobalScope('tenant')
        ->where('student_id', $nullLevelStudent->id)
        ->where('group_id', $atlasGroup->id)
        ->first();
    expect($createdCheckout)->not->toBeNull()
        ->and((string) $createdCheckout->school_id)->toBe((string) $atlas->id)
        ->and(Wallet::where('user_id', $nullLevelUser->id)->exists())->toBeTrue();

    // Remove and re-enroll without duplicate pivot SQL 500
    $this->withHeaders(['X-School-Id' => $atlas->id])
        ->deleteJson("/api/students/{$nullLevelStudent->id}/groups/{$atlasGroup->id}")
        ->assertOk();

    $this->withHeaders(['X-School-Id' => $atlas->id])
        ->postJson("/api/students/{$nullLevelStudent->id}/groups", $payload)
        ->assertOk();
});

test('checkout pay, expenses, and ticket payments auto-initialize missing wallets and pay_by_sessions rejects unenrolled groups cleanly', function () {
    $this->seed(DemoDataSeeder::class);

    $niro = School::where('slug', 'niro-complex')->firstOrFail();
    $superAdmin = User::where('email', 'admin@admin.com')->firstOrFail();
    $teacherUser = User::where('email', 'amine.mansouri@niro.test')->firstOrFail();
    $studentUser = User::where('email', 'lina.student@niro.test')->firstOrFail();
    $student = Student::where('user_id', $studentUser->id)->firstOrFail();

    // Remove wallets to confirm controllers recover without 500 or 422
    Wallet::whereIn('user_id', [$superAdmin->id, $teacherUser->id, $studentUser->id])->delete();

    Passport::actingAs($superAdmin, [], 'api');
    $headers = ['X-School-Id' => $niro->id];

    // 1. Create an expense while admin wallet is missing
    $this->withHeaders($headers)
        ->postJson('/api/expenses', [
            'total' => 500,
            'type' => 'supplies',
            'date' => '2026-12-14',
            'description' => 'Whiteboard markers',
        ])
        ->assertCreated();
    expect(Wallet::where('user_id', $superAdmin->id)->exists())->toBeTrue();

    // Remove wallets again before paying a checkout
    Wallet::whereIn('user_id', [$superAdmin->id, $teacherUser->id, $studentUser->id])->delete();

    $pendingCheckout = \App\Models\Checkout::withoutGlobalScope('tenant')
        ->where('student_id', $student->id)
        ->where('status', '!=', 'paid')
        ->first();

    if ($pendingCheckout) {
        $remaining = max(1, (float) $pendingCheckout->price - (float) $pendingCheckout->discount - (float) $pendingCheckout->paid_price);
        $this->withHeaders($headers)
            ->postJson('/api/checkouts/pay', [
                'checkouts' => [[
                    'id' => $pendingCheckout->id,
                    'paid_price' => $remaining,
                    'discount' => (float) $pendingCheckout->discount,
                ]],
            ])
            ->assertOk();

        expect(Wallet::where('user_id', $superAdmin->id)->exists())->toBeTrue()
            ->and(Wallet::where('user_id', $teacherUser->id)->exists())->toBeTrue()
            ->and(Wallet::where('user_id', $studentUser->id)->exists())->toBeTrue();
    }

    // 2. Unenrolled group within active school in pay_by_sessions returns 422 (never 500)
    $enrolledGroupIds = $student->groups()->withoutGlobalScope('tenant')->pluck('groups.id');
    $unrelatedGroup = Group::withoutGlobalScope('tenant')
        ->where('school_id', $niro->id)
        ->whereNotIn('id', $enrolledGroupIds)
        ->firstOrFail();

    $this->withHeaders($headers)
        ->postJson("/api/checkouts/pay_by_sessions/{$student->id}", [
            'groups' => [[
                'id' => $unrelatedGroup->id,
                'paid_price' => 1000,
                'nb_paid_session' => 1,
            ]],
        ])
        ->assertStatus(422);

    // 3. Create & pay a Dawarat ticket with missing student wallet
    $dawarat = Group::withoutGlobalScope('tenant')
        ->where('school_id', $niro->id)
        ->where('type', 'dawarat')
        ->firstOrFail();

    Wallet::where('user_id', $studentUser->id)->delete();

    $ticketRes = $this->withHeaders($headers)
        ->postJson('/api/tickets', [
            'student_id' => $student->id,
            'dawarat_id' => $dawarat->id,
            'price' => 1500,
            'discount' => 0,
        ])
        ->assertCreated();

    $ticketId = $ticketRes->json('data.id');
    Wallet::where('user_id', $studentUser->id)->delete();

    $this->withHeaders($headers)
        ->postJson("/api/tickets/{$ticketId}/pay", [])
        ->assertOk();

    expect(Wallet::where('user_id', $studentUser->id)->exists())->toBeTrue();
});
