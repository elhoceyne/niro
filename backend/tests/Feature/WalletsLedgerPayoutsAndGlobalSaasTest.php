<?php

use App\Models\Amphi;
use App\Models\Annex;
use App\Models\Checkout;
use App\Models\Client;
use App\Models\Department;
use App\Models\Group;
use App\Models\Level;
use App\Models\Order;
use App\Models\Product;
use App\Models\Room;
use App\Models\School;
use App\Models\Session as ScheduleSession;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\Teacher;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

function setupOpsContext(): array
{
    $admin = User::create([
        'role' => 'admin',
        'firstname' => 'Platform',
        'lastname' => 'Admin',
        'email' => 'platform-admin@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1990-01-01',
        'birthplace' => 'Algiers',
    ]);

    $ownerA = User::create([
        'role' => 'employee',
        'firstname' => 'Owner',
        'lastname' => 'Alpha',
        'email' => 'owner-a@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1988-01-01',
        'birthplace' => 'Algiers',
    ]);

    $schoolA = School::create([
        'owner_id' => $ownerA->id,
        'name' => 'Alpha Academy',
        'slug' => 'alpha-academy',
        'plan' => 'enterprise',
        'status' => 'active',
        'max_departments' => 10,
        'max_students' => 1000,
    ]);
    $ownerA->update(['school_id' => $schoolA->id]);
    $schoolA->members()->syncWithoutDetaching([$ownerA->id => ['role' => 'owner', 'is_default' => true]]);

    $schoolB = School::create([
        'owner_id' => $admin->id,
        'name' => 'Beta Institute',
        'slug' => 'beta-institute',
        'plan' => 'pro',
        'status' => 'active',
        'max_departments' => 3,
        'max_students' => 500,
    ]);

    $deptA = Department::create([
        'school_id' => $schoolA->id,
        'name' => 'Sciences',
        'slug' => 'sciences',
        'type' => 'school',
        'is_active' => true,
        'sort_order' => 1,
    ]);

    $annex = Annex::firstOrCreate(['annex' => 'Main'], ['annex' => 'Main']);
    $room = Room::firstOrCreate(['name' => 'Room-101'], ['name' => 'Room-101']);

    $levelA = Level::withoutGlobalScope('tenant')->create([
        'school_id' => $schoolA->id,
        'department_id' => $deptA->id,
        'education' => 'High School',
        'year' => 3,
        'specialty' => 'Math',
    ]);

    $teacherUser = User::create([
        'role' => 'teacher',
        'firstname' => 'Karim',
        'lastname' => 'Benchikh',
        'email' => 'karim-teacher@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Oran',
        'birthdate' => '1985-04-12',
        'birthplace' => 'Oran',
        'school_id' => $schoolA->id,
        'department_id' => $deptA->id,
    ]);
    $teacher1 = $teacherUser->teacher()->create(['percentage' => 50, 'modules' => 'Mathematics', 'levels' => 'High School']);

    $teacherUser2 = User::create([
        'role' => 'teacher',
        'firstname' => 'Meriem',
        'lastname' => 'Khelifi',
        'email' => 'meriem-teacher@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'female',
        'address' => 'Algiers',
        'birthdate' => '1991-06-20',
        'birthplace' => 'Algiers',
        'school_id' => $schoolA->id,
        'department_id' => $deptA->id,
    ]);
    $teacher2 = $teacherUser2->teacher()->create(['percentage' => 40, 'modules' => 'Computer Science', 'levels' => 'High School']);

    $parentUser = User::create([
        'role' => 'supervisor',
        'firstname' => 'Nabil',
        'lastname' => 'Haddad',
        'email' => 'parent-nabil@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1978-02-14',
        'birthplace' => 'Algiers',
        'school_id' => $schoolA->id,
    ]);
    $supervisor = $parentUser->supervisor()->create([]);

    $studentUser = User::create([
        'role' => 'student',
        'firstname' => 'Yacine',
        'lastname' => 'Haddad',
        'email' => 'yacine-student@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '2007-09-01',
        'birthplace' => 'Algiers',
        'school_id' => $schoolA->id,
        'department_id' => $deptA->id,
        'user_id' => $parentUser->id,
    ]);
    $student = Student::forceCreate([
        'user_id' => $studentUser->id,
        'level_id' => $levelA->id,
        'supervisor_id' => $supervisor->id,
    ]);

    return compact(
        'admin',
        'ownerA',
        'schoolA',
        'schoolB',
        'deptA',
        'annex',
        'room',
        'levelA',
        'teacher1',
        'teacher2',
        'parentUser',
        'supervisor',
        'studentUser',
        'student'
    );
}

test('public school catalog exposes group pricing, dawarat remaining seats, and school products cleanly', function () {
    $ctx = setupOpsContext();

    $group = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'department_id' => $ctx['deptA']->id,
        'level_id' => $ctx['levelA']->id,
        'teacher_id' => $ctx['teacher1']->id,
        'annex' => $ctx['annex']->annex,
        'name' => 'BAC Math Intensive',
        'type' => 'normal',
        'module' => 'Mathematics',
        'capacity' => 25,
        'price_per_month' => 4500,
        'percentage' => 60,
        'nb_session' => 4,
    ]);
    $group->students()->attach($ctx['student']->id);

    // Other school's group must NOT appear in alpha-academy catalog
    $groupB = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolB']->id,
        'annex' => $ctx['annex']->annex,
        'name' => 'Beta Private Group',
        'type' => 'normal',
        'module' => 'English',
        'capacity' => 20,
        'price_per_month' => 3000,
        'percentage' => 50,
        'nb_session' => 4,
    ]);

    Product::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'department_id' => $ctx['deptA']->id,
        'name' => 'Alpha Math Workbook',
        'purchase_price' => 500,
        'price' => 1200,
        'qte' => 15,
        'level' => 'High School',
        'ownership_type' => 'author',
        'author_name' => 'Dr. Mansouri',
        'author_cut_type' => 'fixed',
        'author_cut_value' => 250,
    ]);

    $res = $this->getJson('/api/public/schools/alpha-academy/catalog');
    $res->assertStatus(200);
    expect($res->json('school.slug'))->toBe('alpha-academy');
    expect($res->json('groups'))->toHaveCount(1);
    expect($res->json('groups.0.name'))->toBe('BAC Math Intensive');
    expect((int) $res->json('groups.0.enrolled_count'))->toBe(1);
    expect((int) $res->json('groups.0.remaining_seats'))->toBe(24);
    expect($res->json('products'))->toHaveCount(1);
    expect(collect($res->json('groups'))->pluck('id')->all())->not->toContain($groupB->id);

    $this->getJson('/api/public/schools/unknown-school/catalog')->assertStatus(404);
});

test('parent wallet deposit auto-settles pending checkouts and writes unified in/out ledger transactions', function () {
    $ctx = setupOpsContext();

    $group = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'department_id' => $ctx['deptA']->id,
        'level_id' => $ctx['levelA']->id,
        'teacher_id' => $ctx['teacher1']->id,
        'annex' => $ctx['annex']->annex,
        'name' => 'Physics Group',
        'type' => 'normal',
        'module' => 'Physics',
        'capacity' => 20,
        'price_per_month' => 4000,
        'percentage' => 50,
        'teacher_cut_type' => 'percentage',
        'nb_session' => 4,
    ]);
    $group->students()->attach($ctx['student']->id, ['debt' => 4000, 'nb_session' => 0]);

    $checkout = Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'student_id' => $ctx['student']->id,
        'group_id' => $group->id,
        'month' => 1,
        'nb_session' => 4,
        'price' => 4000,
        'discount' => 0,
        'paid_price' => 0,
        'status' => 'pending',
        'teacher_percentage' => 50,
        'teacher_cut_type' => 'percentage',
    ]);

    // Parent deposits 5000 DZD via BaridiMob with auto_settle enabled
    Passport::actingAs($ctx['parentUser'], [], 'api');
    $depositRes = $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->postJson('/api/wallet/deposit', [
            'amount' => 5000,
            'student_id' => $ctx['student']->id,
            'payment_method' => 'baridimob',
            'auto_settle' => true,
            'notes' => 'Top-up for month 1',
        ]);

    $depositRes->assertStatus(200);
    expect((int) $depositRes->json('auto_settlement.settled_count'))->toBe(1);
    expect((int) $depositRes->json('auto_settlement.remaining_balance'))->toBe(1000);
    expect((int) $depositRes->json('wallet.balance'))->toBe(1000);

    $checkout->refresh();
    expect($checkout->status)->toBe('paid');
    expect((int) $checkout->paid_price)->toBe(4000);
    expect($checkout->payment_method)->toBe('wallet');

    // School B wallet for same student remains isolated (does not exist / 0)
    expect($ctx['studentUser']->walletForSchool($ctx['schoolB']->id))->toBeNull();

    // Super admin or School owner checks unified ledger & CSV export
    Passport::actingAs($ctx['ownerA'], [], 'api');
    $ledgerRes = $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->getJson('/api/ledger/transactions');
    $ledgerRes->assertStatus(200);
    expect((float) $ledgerRes->json('summary.total_in'))->toBeGreaterThanOrEqual(5000);

    $csvRes = $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->get('/api/ledger/transactions/export');
    $csvRes->assertStatus(200);
    expect($csvRes->headers->get('content-type'))->toContain('text/csv');
});

test('group fixed teacher cut, traced payout settlement, voiding, and double-pay prevention (409)', function () {
    $ctx = setupOpsContext();

    $fixedGroup = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'department_id' => $ctx['deptA']->id,
        'level_id' => $ctx['levelA']->id,
        'teacher_id' => $ctx['teacher1']->id,
        'annex' => $ctx['annex']->annex,
        'name' => 'Fixed Salary Math Group',
        'type' => 'normal',
        'module' => 'Math',
        'capacity' => 25,
        'price_per_month' => 4000,
        'percentage' => 0,
        'teacher_cut_type' => 'fixed',
        'teacher_fixed_cut' => 15000,
        'teacher_fixed_scope' => 'per_month',
        'nb_session' => 4,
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
        'teacher_fixed_cut' => 15000,
    ]);

    Passport::actingAs($ctx['ownerA'], [], 'api');
    $preview = $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->getJson('/api/payouts/preview?category=group_teacher');
    $preview->assertStatus(200);
    expect((float) $preview->json('data.0.earned_total'))->toBe(15000.0);
    expect((float) $preview->json('data.0.unpaid_balance'))->toBe(15000.0);

    $recipient = $preview->json('data.0');
    $settlePayload = [
        'category' => 'group_teacher',
        'recipient_key' => $recipient['recipient_key'],
        'recipient_type' => 'teacher',
        'recipient_teacher_id' => $recipient['recipient_teacher_id'],
        'recipient_name' => $recipient['recipient_name'],
        'department_id' => $ctx['deptA']->id,
        'period_month' => 1,
        'period_year' => 2026,
        'payment_method' => 'bank_transfer',
        'items' => $recipient['unpaid_items'],
    ];

    $settleRes = $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->postJson('/api/payouts/settle', $settlePayload);
    $settleRes->assertStatus(201);
    $payoutId = $settleRes->json('payout.id');
    expect((float) $settleRes->json('payout.payout_amount'))->toBe(15000.0);

    // Attempt double payout of identical item -> must fail with 409 Conflict!
    $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->postJson('/api/payouts/settle', $settlePayload)
        ->assertStatus(409);

    // Unpaid balance is now 0
    $previewAfter = $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->getJson('/api/payouts/preview?category=group_teacher');
    expect((float) $previewAfter->json('data.0.unpaid_balance'))->toBe(0.0);
    expect((float) $previewAfter->json('data.0.already_paid'))->toBe(15000.0);

    // Ledger recorded an 'out' teacher_payout transaction of 15000
    $ledger = $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->getJson('/api/ledger/transactions?direction=out&type=teacher_payout');
    expect((float) $ledger->json('summary.total_out'))->toBe(15000.0);

    // Export payouts CSV
    $export = $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->get('/api/payouts/export?category=group_teacher');
    $export->assertStatus(200);

    // Void frees items
    $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->postJson("/api/payouts/{$payoutId}/void")
        ->assertStatus(200);
});

test('dawarat supports multi-teacher sessions, paid tickets ledger, and traced payouts', function () {
    $ctx = setupOpsContext();

    $amphi = Amphi::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'department_id' => $ctx['deptA']->id,
        'name' => 'Grand Hall',
        'location' => 'Building A',
        'capacity' => 50,
        'nb_rows' => 5,
        'nb_columns' => 10,
    ]);

    $dawarat = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'department_id' => $ctx['deptA']->id,
        'level_id' => $ctx['levelA']->id,
        'teacher_id' => $ctx['teacher1']->id,
        'amphi_id' => $amphi->id,
        'annex' => $ctx['annex']->annex,
        'name' => 'BAC Sprint Workshop',
        'type' => 'dawarat',
        'module' => 'Full Stack & Algorithms',
        'capacity' => 40,
        'price_per_month' => 6000,
        'percentage' => 50,
        'nb_session' => 1,
    ]);

    $session = ScheduleSession::create([
        'classroom' => $ctx['room']->name,
        'status' => 'normal',
        'starts_at' => now()->addDays(2),
        'ends_at' => now()->addDays(2)->addHours(3),
        'repeating' => 'none',
        'type' => 'dawarat',
        'group_id' => $dawarat->id,
    ]);

    Passport::actingAs($ctx['admin'], [], 'api');

    // Sync TWO teachers onto the single Dawarat session
    $syncRes = $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->putJson("/api/dawarat/sessions/{$session->id}/teachers", [
            'session_teachers' => [
                ['teacher_id' => $ctx['teacher1']->id, 'cut_type' => 'fixed', 'cut_value' => 8000],
                ['teacher_id' => $ctx['teacher2']->id, 'cut_type' => 'percentage', 'cut_value' => 25],
            ],
        ]);
    $syncRes->assertStatus(200);
    expect($syncRes->json('data'))->toHaveCount(2);

    // Create & pay Dawarat ticket (6,000 DZD) -> creates 'in' dawarat_ticket transaction
    $ticket = Ticket::forceCreate([
        'school_id' => $ctx['schoolA']->id,
        'dawarat_id' => $dawarat->id,
        'student_id' => $ctx['student']->id,
        'title' => 'BAC Sprint Workshop Pass',
        'status' => 'waiting',
        'price' => 6000,
        'seat' => 1,
    ]);

    $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->postJson("/api/tickets/{$ticket->id}/pay", ['user' => ['id' => $ctx['admin']->id]])
        ->assertStatus(200);

    $dawaratPreview = $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->getJson("/api/payouts/preview?category=dawarat_teacher&dawarat_id={$dawarat->id}");
    $dawaratPreview->assertStatus(200);
    expect($dawaratPreview->json('data'))->toHaveCount(2);

    $teacher1Row = collect($dawaratPreview->json('data'))->firstWhere('recipient_teacher_id', $ctx['teacher1']->id);
    $teacher2Row = collect($dawaratPreview->json('data'))->firstWhere('recipient_teacher_id', $ctx['teacher2']->id);
    expect((float) $teacher1Row['earned_total'])->toBe(8000.0);
    expect((float) $teacher2Row['earned_total'])->toBe(1500.0); // 25% of 6000
});

test('library author royalties accrue strictly on paid orders and enforce traced payouts', function () {
    $ctx = setupOpsContext();

    $product = Product::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'department_id' => $ctx['deptA']->id,
        'name' => 'Algorithms Polycopie',
        'purchase_price' => 400,
        'price' => 1500,
        'qte' => 30,
        'level' => 'High School',
        'ownership_type' => 'author',
        'author_name' => 'Prof. Brahimi',
        'author_cut_type' => 'fixed',
        'author_cut_value' => 350,
    ]);

    $client = Client::forceCreate(['user_id' => $ctx['studentUser']->id]);
    $paidOrder = Order::withoutGlobalScope('tenant')->create([
        'school_id' => $ctx['schoolA']->id,
        'client_id' => $client->id,
        'status' => 'pending',
        'total' => 3000,
    ]);
    $paidOrder->products()->attach($product->id, ['qte' => 2, 'price' => 1500]);

    Passport::actingAs($ctx['ownerA'], [], 'api');

    // Pending order accrues 0 royalties
    $beforePay = $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->getJson('/api/payouts/preview?category=library_author');
    expect($beforePay->json('data'))->toHaveCount(0);

    // Pay order -> snapshots author_cut_amount (350 * 2 = 700) & creates library_order 'in' tx
    $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->postJson("/api/orders/{$paidOrder->id}/pay", ['user' => ['id' => $ctx['ownerA']->id]])
        ->assertStatus(200);

    $afterPay = $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->getJson('/api/payouts/preview?category=library_author');
    $afterPay->assertStatus(200);
    expect($afterPay->json('data'))->toHaveCount(1);
    expect((float) $afterPay->json('data.0.unpaid_balance'))->toBe(700.0);

    $authorRow = $afterPay->json('data.0');
    $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->postJson('/api/payouts/settle', [
            'category' => 'library_author',
            'recipient_key' => $authorRow['recipient_key'],
            'recipient_type' => 'author',
            'recipient_name' => $authorRow['recipient_name'],
            'payment_method' => 'cash',
            'items' => $authorRow['unpaid_items'],
        ])
        ->assertStatus(201);

    // Double payout rejected with 409 Conflict
    $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->postJson('/api/payouts/settle', [
            'category' => 'library_author',
            'recipient_key' => $authorRow['recipient_key'],
            'recipient_type' => 'author',
            'recipient_name' => $authorRow['recipient_name'],
            'payment_method' => 'cash',
            'items' => $authorRow['unpaid_items'],
        ])
        ->assertStatus(409);
});

test('per-department expenses, per-school staff RBAC, and super-admin global overview work cleanly', function () {
    $ctx = setupOpsContext();

    Passport::actingAs($ctx['ownerA'], [], 'api');

    // Create a department-scoped expense (writes 'out' ledger tx)
    $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->postJson('/api/expenses', [
            'total' => 2500,
            'type' => 'utilities',
            'date' => '2026-12-15',
            'description' => 'Lab equipment cleaning',
            'department_id' => $ctx['deptA']->id,
        ])
        ->assertStatus(201);

    // Owner manages staff permissions scoped to schoolA
    $staffUser = User::create([
        'role' => 'employee',
        'firstname' => 'Sami',
        'lastname' => 'Staff',
        'email' => 'sami-staff@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1993-03-03',
        'birthplace' => 'Algiers',
        'school_id' => $ctx['schoolA']->id,
    ]);
    $ctx['schoolA']->members()->syncWithoutDetaching([$staffUser->id => ['role' => 'employee']]);

    $permRes = $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->putJson("/api/schools/{$ctx['schoolA']->id}/staff/{$staffUser->id}/permissions", [
            'permissions' => ['students', 'financials'],
        ]);
    $permRes->assertStatus(200);
    expect($staffUser->permissions()->where('school_id', $ctx['schoolA']->id)->pluck('name')->all())
        ->toEqualCanonicalizing(['students', 'financials']);

    // Non-admin owner cannot access Niro Global Overview
    $this->getJson('/api/saas/global-overview')->assertStatus(403);

    // Super Admin accesses Global Platform Overview without selecting a school header
    Passport::actingAs($ctx['admin'], [], 'api');
    $globalRes = $this->getJson('/api/saas/global-overview');
    $globalRes->assertStatus(200);
    expect((int) $globalRes->json('totals.total_schools'))->toBeGreaterThanOrEqual(2);
    expect((float) $globalRes->json('totals.platform_expenses'))->toBeGreaterThanOrEqual(2500.0);

    // Record SaaS subscription payment for School Alpha
    $subRes = $this->postJson('/api/saas/subscriptions/record', [
        'school_id' => $ctx['schoolA']->id,
        'amount' => 19900,
        'payment_method' => 'bank_transfer',
        'plan' => 'enterprise',
        'notes' => 'Annual enterprise renewal',
    ]);
    $subRes->assertStatus(201);

    $exportGlobal = $this->get('/api/saas/global-overview/export');
    $exportGlobal->assertStatus(200);
});
