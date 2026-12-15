<?php

use App\Models\Annex;
use App\Models\Checkout;
use App\Models\Department;
use App\Models\Group;
use App\Models\Level;
use App\Models\NiroEmployeeSchool;
use App\Models\NiroSubscriptionPlan;
use App\Models\Presence;
use App\Models\Room;
use App\Models\School;
use App\Models\Session as ScheduleSession;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\Teacher;
use App\Models\Transaction;
use App\Models\User;
use App\Models\Wallet;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

function setupErpTestFixture(): array
{
    $admin = User::create([
        'role' => 'admin',
        'firstname' => 'Super',
        'lastname' => 'Niro',
        'email' => 'erp-admin@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1990-01-01',
        'birthplace' => 'Algiers',
    ]);

    $ownerA = User::create([
        'role' => 'owner',
        'firstname' => 'Owner',
        'lastname' => 'Alpha',
        'email' => 'erp-owner-a@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1988-01-01',
        'birthplace' => 'Algiers',
    ]);

    $schoolA = School::create([
        'owner_id' => $ownerA->id,
        'name' => 'Alpha School',
        'slug' => 'alpha-erp-school',
        'plan' => 'enterprise',
        'status' => 'active',
        'max_departments' => 10,
        'max_students' => 1000,
    ]);
    $ownerA->update(['school_id' => $schoolA->id]);
    $schoolA->members()->syncWithoutDetaching([$ownerA->id => ['role' => 'owner', 'is_default' => true]]);

    $schoolB = School::create([
        'owner_id' => $admin->id,
        'name' => 'Beta School',
        'slug' => 'beta-erp-school',
        'plan' => 'pro',
        'status' => 'active',
        'max_departments' => 5,
        'max_students' => 500,
    ]);

    $deptA1 = Department::create([
        'school_id' => $schoolA->id,
        'name' => 'Sciences Branch',
        'slug' => 'sciences-branch',
        'type' => 'school',
        'location_type' => 'physical',
        'is_default' => true,
        'is_active' => true,
        'sort_order' => 1,
    ]);
    $deptA2 = Department::create([
        'school_id' => $schoolA->id,
        'name' => 'Languages Virtual',
        'slug' => 'languages-virtual',
        'type' => 'academy',
        'location_type' => 'virtual',
        'is_default' => false,
        'is_active' => true,
        'sort_order' => 2,
    ]);

    $annex = Annex::firstOrCreate(['annex' => 'Main'], ['annex' => 'Main']);
    $room = Room::firstOrCreate(['name' => 'R101'], ['name' => 'R101']);

    $levelA = Level::withoutGlobalScope('tenant')->create([
        'school_id' => $schoolA->id,
        'department_id' => $deptA1->id,
        'education' => 'High School',
        'year' => 3,
        'specialty' => 'Math',
    ]);

    $teacherUser = User::create([
        'role' => 'teacher',
        'firstname' => 'Amine',
        'lastname' => 'Haddad',
        'email' => 'amine-erp@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1985-05-05',
        'birthplace' => 'Algiers',
        'school_id' => $schoolA->id,
    ]);
    $teacherUser->schools()->syncWithoutDetaching([$schoolA->id => ['role' => 'teacher']]);
    $teacher = Teacher::forceCreate([
        'user_id' => $teacherUser->id,
        'modules' => 'Math|Physics',
        'levels' => 'High School',
        'percentage' => 50,
    ]);

    $studentUser = User::create([
        'role' => 'student',
        'firstname' => 'Yasmine',
        'lastname' => 'Khelifi',
        'email' => 'yasmine-erp@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'female',
        'address' => 'Algiers',
        'birthdate' => '2008-03-01',
        'birthplace' => 'Algiers',
        'school_id' => $schoolA->id,
    ]);
    $studentUser->schools()->syncWithoutDetaching([$schoolA->id => ['role' => 'student']]);
    $studentUser->schools()->syncWithoutDetaching([$schoolB->id => ['role' => 'student']]);
    $student = Student::forceCreate([
        'user_id' => $studentUser->id,
        'level_id' => $levelA->id,
    ]);

    $parentUser = User::create([
        'role' => 'supervisor',
        'firstname' => 'Rachid',
        'lastname' => 'Khelifi',
        'email' => 'rachid-parent@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1975-01-01',
        'birthplace' => 'Algiers',
        'school_id' => $schoolA->id,
    ]);
    $parentUser->schools()->syncWithoutDetaching([$schoolA->id => ['role' => 'supervisor']]);
    $supervisor = Supervisor::forceCreate(['user_id' => $parentUser->id]);
    $student->forceFill(['supervisor_id' => $supervisor->id])->save();

    $groupA = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $schoolA->id,
        'department_id' => $deptA1->id,
        'level_id' => $levelA->id,
        'teacher_id' => $teacher->id,
        'annex' => $annex->annex,
        'name' => 'Math Mastery A',
        'type' => 'normal',
        'module' => 'Math',
        'capacity' => 25,
        'price_per_month' => 4000,
        'percentage' => 50,
        'teacher_cut_type' => 'percentage',
        'nb_session' => 4,
        'current_month' => 3,
        'current_nb_session' => 1,
        'billing_interval' => 'custom_weeks',
        'billing_interval_count' => 5,
    ]);
    $groupA->students()->attach($student->id, [
        'first_session' => 1,
        'first_month' => 1,
        'status' => 'active',
        'debt' => 4000,
        'nb_session' => 2,
    ]);

    $groupB = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $schoolB->id,
        'annex' => $annex->annex,
        'name' => 'Beta Chemistry',
        'type' => 'normal',
        'module' => 'Chemistry',
        'capacity' => 20,
        'price_per_month' => 3500,
        'percentage' => 50,
        'nb_session' => 4,
        'current_month' => 2,
        'current_nb_session' => 1,
    ]);
    $groupB->students()->attach($student->id, [
        'first_session' => 1,
        'first_month' => 2,
        'status' => 'active',
        'debt' => 3500,
        'nb_session' => 0,
    ]);

    return compact(
        'admin',
        'ownerA',
        'schoolA',
        'schoolB',
        'deptA1',
        'deptA2',
        'annex',
        'room',
        'levelA',
        'teacherUser',
        'teacher',
        'studentUser',
        'student',
        'parentUser',
        'supervisor',
        'groupA',
        'groupB'
    );
}

test('per-group payment supports settle_existing (wallet & 100% waiver), advance_periods, by_sessions, and blocks students (403)', function () {
    $ctx = setupErpTestFixture();
    $headers = ['X-School-Id' => $ctx['schoolA']->id];

    // Seed wallet with 10000 DZD for student in School A
    Wallet::create([
        'user_id' => $ctx['studentUser']->id,
        'school_id' => $ctx['schoolA']->id,
        'balance' => 10000,
        'auto_checkout' => false,
    ]);

    $checkout1 = Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $ctx['groupA']->id,
        'month' => 1,
        'nb_session' => 4,
        'price' => 4000,
        'discount' => 0,
        'paid_price' => 0,
        'status' => 'pending',
        'teacher_percentage' => 50,
    ]);

    $checkout2 = Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $ctx['groupA']->id,
        'month' => 2,
        'nb_session' => 4,
        'price' => 4000,
        'discount' => 0,
        'paid_price' => 0,
        'status' => 'pending',
        'teacher_percentage' => 50,
    ]);

    // Student cannot invoke pay-group
    Passport::actingAs($ctx['studentUser'], [], 'api');
    $this->withHeaders($headers)
        ->postJson('/api/checkouts/pay-group', [
            'student_id' => $ctx['student']->id,
            'group_id' => $ctx['groupA']->id,
            'mode' => 'advance_periods',
            'periods_count' => 1,
        ])
        ->assertStatus(403);

    Passport::actingAs($ctx['ownerA'], [], 'api');

    // 1. Settle checkout1 via student wallet (deducts 4000)
    $this->withHeaders($headers)
        ->postJson('/api/checkouts/pay-group', [
            'student_id' => $ctx['student']->id,
            'group_id' => $ctx['groupA']->id,
            'mode' => 'settle_existing',
            'checkout_id' => $checkout1->id,
            'payment_method' => 'wallet',
            'amount' => 4000,
        ])
        ->assertOk()
        ->assertJsonPath('checkout.status', 'paid');

    $wallet = Wallet::where('user_id', $ctx['studentUser']->id)->where('school_id', $ctx['schoolA']->id)->firstOrFail();
    expect((int) $wallet->balance)->toBe(6000);

    // 2. 100% exclusion waiver on checkout2 (amount 0, client_excluded)
    $this->withHeaders($headers)
        ->postJson('/api/checkouts/pay-group', [
            'student_id' => $ctx['student']->id,
            'group_id' => $ctx['groupA']->id,
            'mode' => 'settle_existing',
            'checkout_id' => $checkout2->id,
            'payment_method' => 'cash',
            'amount' => 0,
            'discount' => 4000,
            'discount_bearer' => 'school',
            'exclusion_status' => 'client_excluded',
            'discount_reason' => 'Scholarship waiver',
        ])
        ->assertOk()
        ->assertJsonPath('checkout.status', 'paid')
        ->assertJsonPath('checkout.exclusion_status', 'client_excluded');

    // 3. Advance periods (3 future months)
    $advRes = $this->withHeaders($headers)
        ->postJson('/api/checkouts/pay-group', [
            'student_id' => $ctx['student']->id,
            'group_id' => $ctx['groupA']->id,
            'mode' => 'advance_periods',
            'periods_count' => 3,
            'payment_method' => 'cash',
        ])
        ->assertCreated();
    expect($advRes->json('checkouts'))->toHaveCount(3);

    // 4. By sessions (4 sessions)
    $this->withHeaders($headers)
        ->postJson('/api/checkouts/pay-group', [
            'student_id' => $ctx['student']->id,
            'group_id' => $ctx['groupA']->id,
            'mode' => 'by_sessions',
            'sessions_count' => 4,
            'payment_method' => 'cash',
        ])
        ->assertCreated();

    $pivot = $ctx['groupA']->students()->withoutGlobalScope('tenant')->whereKey($ctx['student']->id)->first()->pivot;
    expect((int) $pivot->nb_paid_session)->toBe(4);
});

test('student activation and stop-subscription settlement modes work accurately', function () {
    $ctx = setupErpTestFixture();
    $headers = ['X-School-Id' => $ctx['schoolA']->id];

    expect($ctx['studentUser']->email_verified_at)->toBeNull();

    Passport::actingAs($ctx['ownerA'], [], 'api');

    $this->withHeaders($headers)
        ->postJson("/api/students/{$ctx['student']->id}/activate")
        ->assertOk()
        ->assertJsonPath('is_active', true);

    $this->withHeaders($headers)
        ->getJson("/api/principal-desk/students/{$ctx['student']->id}/summary")
        ->assertOk()
        ->assertJsonPath('student.is_active', true);

    // Add unpaid checkout and stop with waive_all
    Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $ctx['groupA']->id,
        'month' => 3,
        'nb_session' => 4,
        'price' => 4000,
        'discount' => 0,
        'paid_price' => 0,
        'status' => 'pending',
        'teacher_percentage' => 50,
    ]);

    $this->withHeaders($headers)
        ->postJson("/api/principal-desk/students/{$ctx['student']->id}/groups/{$ctx['groupA']->id}/stop", [
            'stop_settlement_mode' => 'waive_all',
            'discount_bearer' => 'both',
            'discount_reason' => 'Student withdrew early',
        ])
        ->assertOk()
        ->assertJsonPath('remaining_debt', 0);

    $pivot = $ctx['groupA']->students()->withoutGlobalScope('tenant')->whereKey($ctx['student']->id)->first()->pivot;
    expect($pivot->status)->toBe('stopped');
});

test('teacher payout calculation respects discount_bearer, exclusion_status, and only_passed_periods', function () {
    $ctx = setupErpTestFixture();
    $headers = ['X-School-Id' => $ctx['schoolA']->id];
    // groupA current_month is 3, percentage is 50

    // Passed month 1: price 4000, discount 1000 absorbed by SCHOOL -> paid 3000 -> teacher keeps 50% of 4000 = 2000
    Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $ctx['groupA']->id,
        'month' => 1,
        'nb_session' => 4,
        'price' => 4000,
        'discount' => 1000,
        'discount_bearer' => 'school',
        'paid_price' => 3000,
        'status' => 'paid',
        'teacher_percentage' => 50,
    ]);

    // Passed month 2: teacher excluded -> 0 share despite paid_price 4000
    Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $ctx['groupA']->id,
        'month' => 2,
        'nb_session' => 4,
        'price' => 4000,
        'discount' => 0,
        'exclusion_status' => 'teacher_excluded',
        'paid_price' => 4000,
        'status' => 'paid',
        'teacher_percentage' => 50,
    ]);

    // Current month 3 (not yet passed): paid 4000 -> 2000 share if not filtering passed only
    Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $ctx['groupA']->id,
        'month' => 3,
        'nb_session' => 4,
        'price' => 4000,
        'discount' => 0,
        'paid_price' => 4000,
        'status' => 'paid',
        'teacher_percentage' => 50,
    ]);

    Passport::actingAs($ctx['ownerA'], [], 'api');

    $passedRes = $this->withHeaders($headers)
        ->getJson('/api/payouts/preview?category=group_teacher&only_passed_periods=1')
        ->assertOk();
    expect((float) $passedRes->json('data.0.unpaid_balance'))->toBe(2000.0);
    expect((int) $passedRes->json('data.0.case_breakdown.teacher_excluded'))->toBe(1);

    $allRes = $this->withHeaders($headers)
        ->getJson('/api/payouts/preview?category=group_teacher')
        ->assertOk();
    expect((float) $allRes->json('data.0.unpaid_balance'))->toBe(4000.0);
});

test('cross-department physical room booking conflict returns 409 and recovery sessions preserve student paid sessions', function () {
    $ctx = setupErpTestFixture();
    $headers = ['X-School-Id' => $ctx['schoolA']->id];

    $groupInDept2 = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'department_id' => $ctx['deptA2']->id,
        'level_id' => $ctx['levelA']->id,
        'teacher_id' => $ctx['teacher']->id,
        'annex' => $ctx['annex']->annex,
        'name' => 'English Group B',
        'type' => 'normal',
        'module' => 'English',
        'capacity' => 20,
        'price_per_month' => 3000,
        'percentage' => 50,
        'nb_session' => 4,
    ]);

    Passport::actingAs($ctx['ownerA'], [], 'api');

    // Book R101 in deptA1 for Monday 10:00-12:00 weekly
    $this->withHeaders($headers)
        ->postJson("/api/groups/{$ctx['groupA']->id}/sessions", [
            'classroom' => 'R101',
            'starts_at' => '2026-12-21 10:00:00',
            'ends_at' => '2026-12-21 12:00:00',
            'repeating' => 'weekly',
            'session_category' => 'paid',
        ])
        ->assertOk();

    // Booking R101 in deptA2 at overlapping time returns 409 Conflict
    $this->withHeaders($headers)
        ->postJson("/api/groups/{$groupInDept2->id}/sessions", [
            'classroom' => 'R101',
            'starts_at' => '2026-12-21 11:00:00',
            'ends_at' => '2026-12-21 13:00:00',
            'repeating' => 'weekly',
            'session_category' => 'paid',
        ])
        ->assertStatus(409)
        ->assertJsonPath('conflict.classroom', 'R101');

    // Guest attendance in another group & recovery session preserves paid session count
    Room::firstOrCreate(['name' => 'R102'], ['name' => 'R102']);
    $recSession = ScheduleSession::create([
        'group_id' => $ctx['groupA']->id,
        'classroom' => 'R102',
        'starts_at' => '2026-12-22 14:00:00',
        'ends_at' => '2026-12-22 16:00:00',
        'repeating' => 'once',
        'session_category' => 'recovery_teacher_absence',
        'original_date' => '2026-12-20',
    ]);

    $presence = Presence::create([
        'group_id' => $ctx['groupA']->id,
        'session_id' => $recSession->id,
        'month' => $ctx['groupA']->current_month,
        'session_number' => $ctx['groupA']->current_nb_session,
        'status' => 'started',
        'type' => 'normal',
        'session_category' => 'recovery_teacher_absence',
        'starts_at' => now()->subHours(3),
        'ends_at' => now()->subHour(),
    ]);

    $this->withHeaders($headers)
        ->postJson('/api/attendance/mark/presence', [
            'presence' => $presence->id,
            'student' => $ctx['student']->id,
            'attendance_mode' => 'guest_other_group',
            'source_group_id' => $groupInDept2->id,
        ])
        ->assertOk();

    // Close presences -> recovery session MUST NOT deduct nb_session (stays 2)
    $this->withHeaders($headers)->getJson('/api/attendance/presences')->assertOk();
    $pivot = $ctx['groupA']->students()->withoutGlobalScope('tenant')->whereKey($ctx['student']->id)->first()->pivot;
    expect((int) $pivot->nb_session)->toBe(2);
});

test('niro platform ERP manages plans, expenses, employee client scoping, and enforces school owner permission immutability', function () {
    $ctx = setupErpTestFixture();

    Passport::actingAs($ctx['admin'], [], 'api');

    // Plans
    $this->postJson('/api/saas/platform/plans', [
        'code' => 'custom_vip',
        'name' => 'Custom VIP',
        'monthly_price' => 30000,
        'annual_discount_percent' => 25,
    ])->assertCreated()->assertJsonPath('plan.annual_price', 270000);

    // Expense -> Mark Paid -> writes niro_expense tx
    $expRes = $this->postJson('/api/saas/platform/expenses', [
        'title' => 'Cloud Cluster December',
        'category' => 'infrastructure',
        'recurrence' => 'monthly',
        'amount' => 15000,
        'due_date' => '2026-12-15',
        'status' => 'pending',
    ])->assertCreated();
    $expId = $expRes->json('expense.id');

    $this->postJson("/api/saas/platform/expenses/{$expId}/pay", ['payment_method' => 'bank_transfer'])
        ->assertOk()
        ->assertJsonPath('expense.status', 'paid');

    expect(Transaction::where('type', 'niro_expense')->where('reference_id', $expId)->exists())->toBeTrue();

    // Create Niro platform employee assigned ONLY to schoolA
    $empRes = $this->postJson('/api/saas/platform/employees', [
        'firstname' => 'Nabil',
        'lastname' => 'Account',
        'email' => 'nabil-niro@niro.test',
        'password' => 'secret123',
        'permissions' => ['saas_clients', 'saas_financials'],
        'assigned_school_ids' => [$ctx['schoolA']->id],
    ])->assertCreated();

    $niroEmployee = User::findOrFail($empRes->json('employee.id'));
    Passport::actingAs($niroEmployee, [], 'api');

    $overviewRes = $this->getJson('/api/saas/global-overview')->assertOk();
    $returnedIds = collect($overviewRes->json('schools'))->pluck('id')->all();
    expect($returnedIds)->toContain($ctx['schoolA']->id)
        ->and($returnedIds)->not->toContain($ctx['schoolB']->id);

    // School Owner permission immutability + Feature flags update
    Passport::actingAs($ctx['admin'], [], 'api');
    $this->putJson("/api/schools/{$ctx['schoolA']->id}/staff/{$ctx['ownerA']->id}/permissions", [
        'permissions' => ['students'],
    ])->assertStatus(403);

    $this->putJson("/api/schools/{$ctx['schoolA']->id}", [
        'feature_flags' => ['online_exams' => false, 'elearn' => true],
    ])->assertOk()->assertJsonPath('feature_flags.online_exams', false);
});

test('cross-school parent and personal portals isolate schools from each other while uniting the family/user view', function () {
    $ctx = setupErpTestFixture();

    Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $ctx['groupA']->id,
        'month' => 1,
        'nb_session' => 4,
        'price' => 4000,
        'discount' => 0,
        'paid_price' => 0,
        'status' => 'pending',
        'teacher_percentage' => 50,
    ]);
    Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolB']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $ctx['groupB']->id,
        'month' => 2,
        'nb_session' => 4,
        'price' => 3500,
        'discount' => 0,
        'paid_price' => 0,
        'status' => 'pending',
        'teacher_percentage' => 50,
    ]);

    // School A Principal Desk summary MUST only return Alpha School data, never Beta School
    Passport::actingAs($ctx['ownerA'], [], 'api');
    $schoolSummary = $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->getJson("/api/principal-desk/students/{$ctx['student']->id}/summary")
        ->assertOk();
    expect(collect($schoolSummary->json('groups'))->pluck('id')->all())
        ->toContain($ctx['groupA']->id)
        ->not->toContain($ctx['groupB']->id);

    // Parent Portal shows child's groups & checkouts across BOTH School A and School B
    Passport::actingAs($ctx['parentUser'], [], 'api');
    $parentRes = $this->getJson('/api/parent/portal')->assertOk();
    expect($parentRes->json('children.0.schools'))->toHaveCount(2);

    // Parent deposits in School A & auto-settles School A checkout
    $this->postJson('/api/parent/wallet/deposit', [
        'student_id' => $ctx['student']->id,
        'school_id' => $ctx['schoolA']->id,
        'amount' => 5000,
        'payment_method' => 'baridimob',
        'auto_settle' => true,
    ])->assertOk();

    expect((int) $parentRes->json('children.0.schools.0.wallet.balance'))->toBe(0);
    $refreshed = $this->getJson('/api/parent/portal')->assertOk();
    $schoolASection = collect($refreshed->json('children.0.schools'))->firstWhere('school.id', $ctx['schoolA']->id);
    expect((int) $schoolASection['wallet']['balance'])->toBe(1000)
        ->and((float) $schoolASection['total_debt'])->toBe(0.0);

    // Unified Personal My Portal across School A & School B
    Passport::actingAs($ctx['studentUser'], [], 'api');
    $meRes = $this->getJson('/api/me/portal')->assertOk();
    expect(collect($meRes->json('groups'))->pluck('school_id')->unique()->count())->toBe(2);
});

test('rules 1-3: exclusions, discount_bearer, passed vs in-progress periods, and per_session session_mode payout math', function () {
    $ctx = setupErpTestFixture();
    $headers = ['X-School-Id' => $ctx['schoolA']->id];
    $ctx['groupA']->update(['current_month' => 3]);

    // Passed month 1: client_excluded (paid_price = 0, discount = 4000, school bears it -> teacher still gets 2000)
    Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $ctx['groupA']->id,
        'month' => 1,
        'nb_session' => 4,
        'price' => 4000,
        'discount' => 4000,
        'discount_bearer' => 'school',
        'exclusion_status' => 'client_excluded',
        'paid_price' => 0,
        'status' => 'paid',
        'teacher_percentage' => 50,
    ]);

    // Passed month 2: teacher_excluded -> teacher gets 0
    Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $ctx['groupA']->id,
        'month' => 2,
        'nb_session' => 4,
        'price' => 4000,
        'discount' => 4000,
        'discount_bearer' => 'teacher',
        'exclusion_status' => 'teacher_excluded',
        'paid_price' => 0,
        'status' => 'paid',
        'teacher_percentage' => 50,
    ]);

    // Current in-progress month 3: discount_bearer = 'teacher' (4000 - 1000 = 3000 * 50% = 1500)
    Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $ctx['groupA']->id,
        'month' => 3,
        'nb_session' => 4,
        'price' => 4000,
        'discount' => 1000,
        'discount_bearer' => 'teacher',
        'exclusion_status' => 'none',
        'paid_price' => 3000,
        'status' => 'paid',
        'teacher_percentage' => 50,
    ]);

    Passport::actingAs($ctx['ownerA'], [], 'api');
    $allPreview = $this->withHeaders($headers)
        ->getJson('/api/payouts/preview?category=group_teacher')
        ->assertOk();

    $row = collect($allPreview->json('data'))->firstWhere('recipient_teacher_id', $ctx['teacher']->id);
    expect((float) $row['passed_unpaid_balance'])->toBe(2000.0)
        ->and((float) $row['in_progress_balance'])->toBe(1000.0)
        ->and((float) $row['unpaid_balance'])->toBe(3000.0);

    $passedOnlyPreview = $this->withHeaders($headers)
        ->getJson('/api/payouts/preview?category=group_teacher&only_passed_periods=1')
        ->assertOk();
    $passedRow = collect($passedOnlyPreview->json('data'))->firstWhere('recipient_teacher_id', $ctx['teacher']->id);
    expect((float) $passedRow['unpaid_balance'])->toBe(2000.0)
        ->and(count($passedRow['unpaid_items']))->toBe(1);

    // Fixed per_session cut: counts paid, early_reschedule, recovery_teacher_absence; skips free_extra
    $fixedGroup = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'annex' => $ctx['annex']->annex,
        'level_id' => $ctx['levelA']->id,
        'teacher_id' => $ctx['teacher']->id,
        'department_id' => $ctx['deptA1']->id,
        'name' => 'Fixed Session Workshop',
        'type' => 'normal',
        'module' => 'Physics',
        'capacity' => 20,
        'price_per_month' => 4000,
        'percentage' => 0,
        'teacher_cut_type' => 'fixed',
        'teacher_fixed_cut' => 800,
        'teacher_fixed_scope' => 'per_session',
        'nb_session' => 4,
        'current_month' => 2,
        'current_nb_session' => 1,
    ]);

    Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $fixedGroup->id,
        'month' => 1,
        'nb_session' => 4,
        'price' => 4000,
        'discount' => 0,
        'paid_price' => 4000,
        'status' => 'paid',
        'teacher_percentage' => 0,
        'teacher_cut_type' => 'fixed',
        'teacher_fixed_cut' => 800,
    ]);

    foreach (['paid', 'early_reschedule', 'recovery_teacher_absence', 'free_extra'] as $idx => $mode) {
        Presence::create([
            'group_id' => $fixedGroup->id,
            'month' => 1,
            'session_number' => $idx + 1,
            'starts_at' => now()->subDays(10 - $idx),
            'ends_at' => now()->subDays(10 - $idx)->addHour(),
            'status' => 'ended',
            'type' => 'normal',
            'session_category' => $mode,
        ]);
    }

    $fixedPreview = $this->withHeaders($headers)
        ->getJson('/api/payouts/preview?category=group_teacher&only_passed_periods=1')
        ->assertOk();
    $fixedTeacherRow = collect($fixedPreview->json('data'))->firstWhere('recipient_teacher_id', $ctx['teacher']->id);
    $fixedItem = collect($fixedTeacherRow['unpaid_items'])->firstWhere('group_name', 'Fixed Session Workshop');
    expect((float) $fixedItem['payout_amount'])->toBe(2400.0);
});

test('rules 4-5: student activation gates group enrollment and 2 consecutive absences notify without auto-stopping', function () {
    $ctx = setupErpTestFixture();
    $headers = ['X-School-Id' => $ctx['schoolA']->id];

    $newStudentUser = User::create([
        'role' => 'student',
        'firstname' => 'Pending',
        'lastname' => 'User',
        'email' => 'pending-activation@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'female',
        'address' => 'Algiers',
        'birthdate' => '2007-05-01',
        'birthplace' => 'Algiers',
        'school_id' => $ctx['schoolA']->id,
    ]);
    $newStudent = new Student();
    $newStudent->user_id = $newStudentUser->id;
    $newStudent->level_id = $ctx['levelA']->id;
    $newStudent->supervisor_id = $ctx['supervisor']->id;
    $newStudent->save();

    Passport::actingAs($ctx['ownerA'], [], 'api');
    $enrollPayload = [
        'groups' => [[
            'id' => $ctx['groupA']->id,
            'price_per_month' => 4000,
            'nb_session' => 4,
            'rest_session' => 4,
            'discount' => 0,
            'current_month' => 1,
            'current_nb_session' => 1,
            'percentage' => 50,
        ]],
    ];

    $this->withHeaders($headers)
        ->postJson("/api/students/{$newStudent->id}/groups", $enrollPayload)
        ->assertStatus(422);

    $this->withHeaders($headers)
        ->postJson("/api/students/{$newStudent->id}/activate")
        ->assertOk();

    $this->withHeaders($headers)
        ->postJson("/api/students/{$newStudent->id}/groups", $enrollPayload)
        ->assertOk();

    // Two consecutive absences must notify without stopping the student's subscription
    for ($s = 1; $s <= 2; $s++) {
        $p = Presence::create([
            'group_id' => $ctx['groupA']->id,
            'month' => 1,
            'session_number' => $s,
            'starts_at' => now()->subDays(5 - $s)->subHours(2),
            'ends_at' => now()->subDays(5 - $s),
            'status' => 'started',
            'type' => 'normal',
            'session_category' => 'paid',
        ]);
        $p->students()->syncWithoutDetaching([
            $ctx['student']->id => ['status' => 'absent', 'type' => 'normal', 'notes' => 'Missed class'],
        ]);
    }

    $this->withHeaders($headers)->getJson('/api/attendance/presences')->assertOk();

    $pivotStatus = \Illuminate\Support\Facades\DB::table('group_student')
        ->where('group_id', $ctx['groupA']->id)
        ->where('student_id', $ctx['student']->id)
        ->value('status');
    expect($pivotStatus)->toBe('active');
    expect(\App\Models\Notification::where('user_id', $ctx['studentUser']->id)->where('type', 'absence_alert')->exists())->toBeTrue();

    // Cross-group makeup updates note on source_group_id's latest absent row
    $otherGroup = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'annex' => $ctx['annex']->annex,
        'level_id' => $ctx['levelA']->id,
        'teacher_id' => $ctx['teacher']->id,
        'name' => 'Alpha Makeup Target',
        'type' => 'normal',
        'module' => 'Math',
        'capacity' => 20,
        'price_per_month' => 4000,
        'percentage' => 50,
        'nb_session' => 4,
        'current_month' => 1,
        'current_nb_session' => 1,
    ]);
    $makeupPresence = Presence::create([
        'group_id' => $otherGroup->id,
        'month' => 1,
        'session_number' => 1,
        'starts_at' => now()->subHour(),
        'ends_at' => now()->addHour(),
        'status' => 'started',
        'type' => 'normal',
        'session_category' => 'paid',
    ]);

    $this->withHeaders($headers)->postJson('/api/attendance/mark/presence', [
        'presence' => $makeupPresence->id,
        'student' => $ctx['student']->id,
        'attendance_mode' => 'makeup_absence',
        'source_group_id' => $ctx['groupA']->id,
    ])->assertOk();

    $sourceNote = \Illuminate\Support\Facades\DB::table('presence_student')
        ->join('presences', 'presences.id', '=', 'presence_student.presence_id')
        ->where('presences.group_id', $ctx['groupA']->id)
        ->where('presence_student.student_id', $ctx['student']->id)
        ->orderByDesc('presences.starts_at')
        ->value('presence_student.notes');
    expect(str_contains((string) $sourceNote, 'Makeup attended in'))->toBeTrue();
});

test('rules 6-7: global parent wallet allocate & pay, feature flag enforcement (403), and yearly SaaS subscription platform wallet', function () {
    $ctx = setupErpTestFixture();

    Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $ctx['groupA']->id,
        'month' => 1,
        'nb_session' => 4,
        'price' => 4000,
        'discount' => 0,
        'paid_price' => 0,
        'status' => 'pending',
        'teacher_percentage' => 50,
    ]);
    $checkoutB = Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolB']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $ctx['groupB']->id,
        'month' => 2,
        'nb_session' => 4,
        'price' => 3500,
        'discount' => 0,
        'paid_price' => 0,
        'status' => 'pending',
        'teacher_percentage' => 50,
    ]);

    // Rule 6: Parent tops up Global Wallet, allocates 4000 to School A (auto-settles School A checkout),
    // then pays School B checkout directly from Global Parent Wallet
    Passport::actingAs($ctx['parentUser'], [], 'api');
    $topup = $this->postJson('/api/parent/wallet/deposit', [
        'amount' => 10000,
        'payment_method' => 'baridimob',
    ])->assertOk();
    expect((float) $topup->json('parent_wallet.balance'))->toBe(10000.0);

    $alloc = $this->postJson('/api/parent/wallet/allocate', [
        'student_id' => $ctx['student']->id,
        'school_id' => $ctx['schoolA']->id,
        'amount' => 4000,
        'auto_settle' => true,
    ])->assertOk();
    expect((float) $alloc->json('parent_wallet.balance'))->toBe(6000.0)
        ->and((float) $alloc->json('child_wallet.balance'))->toBe(0.0);

    $payB = $this->postJson('/api/parent/checkouts/pay', [
        'student_id' => $ctx['student']->id,
        'school_id' => $ctx['schoolB']->id,
        'checkout_ids' => [$checkoutB->id],
        'payment_method' => 'parent_wallet',
    ])->assertOk();
    expect((float) $payB->json('parent_wallet.balance'))->toBe(2500.0);

    // Rule 7a: feature_flags.online_exams = false blocks /api/exams with 403
    Passport::actingAs($ctx['admin'], [], 'api');
    $this->putJson("/api/schools/{$ctx['schoolA']->id}", [
        'feature_flags' => ['online_exams' => false, 'library' => true, 'dawarat' => true, 'ai_agent' => true],
    ])->assertOk();

    Passport::actingAs($ctx['ownerA'], [], 'api');
    $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->getJson('/api/exams')
        ->assertStatus(403);

    Passport::actingAs($ctx['admin'], [], 'api');
    $this->putJson("/api/schools/{$ctx['schoolA']->id}", [
        'feature_flags' => ['online_exams' => true, 'library' => true, 'dawarat' => true, 'ai_agent' => true],
    ])->assertOk();

    Passport::actingAs($ctx['ownerA'], [], 'api');
    $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->getJson('/api/exams')
        ->assertOk();

    // Rule 7b: Yearly SaaS subscription credits Platform Wallet and expense debits it
    Passport::actingAs($ctx['admin'], [], 'api');
    $subRes = $this->postJson('/api/saas/subscriptions/record', [
        'school_id' => $ctx['schoolA']->id,
        'plan' => 'pro',
        'billing_cycle' => 'yearly',
        'amount' => 144000,
        'applied_discount_percent' => 20,
        'payment_method' => 'bank_transfer',
    ])->assertCreated();

    expect($subRes->json('school.billing_cycle'))->toBe('yearly')
        ->and((float) $subRes->json('school.applied_discount_percent'))->toBe(20.0);

    $expRes = $this->postJson('/api/saas/platform/expenses', [
        'title' => 'Server Yearly Lease',
        'category' => 'infrastructure',
        'recurrence' => 'one_time',
        'amount' => 44000,
        'due_date' => '2026-12-15',
        'status' => 'paid',
        'payment_method' => 'bank_transfer',
    ])->assertCreated();

    $finRes = $this->getJson('/api/saas/platform/financials')->assertOk();
    expect((float) $finRes->json('summary.platform_wallet_balance'))->toBe(100000.0);
});
