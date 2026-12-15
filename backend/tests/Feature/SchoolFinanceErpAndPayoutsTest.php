<?php

use App\Models\Checkout;
use App\Models\Department;
use App\Models\Expense;
use App\Models\Group;
use App\Models\Level;
use App\Models\Payout;
use App\Models\PayoutItem;
use App\Models\School;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\Transaction;
use App\Models\User;
use Database\Seeders\DemoDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

test('school expenses support department scoping, cross-school 422 guard, ledger entries, filters and CSV export', function () {
    $this->seed(DemoDataSeeder::class);

    $school1 = School::where('slug', 'niro-complex')->firstOrFail();
    $school2 = School::where('slug', 'atlas-stem')->firstOrFail();
    $school1Admin = User::where('email', 'admin.niro@niro.test')->firstOrFail();

    $dept1 = $school1->departments()->orderBy('sort_order')->firstOrFail();
    $otherSchoolDept = Department::withoutGlobalScope('tenant')
        ->where('school_id', $school2->id)
        ->firstOrFail();

    Passport::actingAs($school1Admin, [], 'api');
    $headers = [
        'X-School-Id' => $school1->id,
        'X-Department-Id' => $dept1->id,
    ];

    // 1. Cross-school department_id is rejected with 422
    $this->withHeaders($headers)
        ->postJson('/api/expenses', [
            'total' => 500,
            'type' => 'CrossTenant',
            'date' => '2026-12-15',
            'description' => 'Should fail validation',
            'department_id' => $otherSchoolDept->id,
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['department_id']);

    // 2. Create department-scoped expense -> 201 + outflow ledger row
    $deptMarker = 'EXP-DEPT-' . Str::upper(Str::random(6));
    $deptExpenseRes = $this->withHeaders($headers)
        ->postJson('/api/expenses', [
            'total' => 1250,
            'type' => 'Supplies',
            'date' => '2026-12-15',
            'description' => $deptMarker,
            'department_id' => $dept1->id,
            'payment_method' => 'ccp',
        ])
        ->assertCreated();
    $deptExpenseId = $deptExpenseRes->json('id');
    expect($deptExpenseRes->json('department_id'))->toBe($dept1->id);

    $ledgerDept = Transaction::withoutGlobalScope('tenant')
        ->where('school_id', $school1->id)
        ->where('reference_type', 'expense')
        ->where('reference_id', $deptExpenseId)
        ->where('type', 'expense')
        ->firstOrFail();
    expect($ledgerDept->direction)->toBe('out')
        ->and((float) $ledgerDept->amount)->toBe(1250.0)
        ->and($ledgerDept->department_id)->toBe($dept1->id)
        ->and($ledgerDept->payment_method)->toBe('ccp');

    // 3. Create school-wide expense (department_id = null) -> 201
    $wideMarker = 'EXP-WIDE-' . Str::upper(Str::random(6));
    $wideExpenseRes = $this->withHeaders($headers)
        ->postJson('/api/expenses', [
            'total' => 3000,
            'type' => 'Utilities',
            'date' => '2026-12-15',
            'description' => $wideMarker,
            'department_id' => null,
            'payment_method' => 'cash',
        ])
        ->assertCreated();
    $wideExpenseId = $wideExpenseRes->json('id');
    expect($wideExpenseRes->json('department_id'))->toBeNull();

    // 4. Filter expenses by school_wide vs specific department
    $schoolWideIds = collect($this->withHeaders($headers)
        ->getJson('/api/expenses?department_id=school_wide')
        ->assertOk()
        ->json())
        ->pluck('id')
        ->all();
    expect($schoolWideIds)->toContain($wideExpenseId)
        ->not->toContain($deptExpenseId);

    $deptOnlyIds = collect($this->withHeaders($headers)
        ->getJson("/api/expenses?department_id={$dept1->id}")
        ->assertOk()
        ->json())
        ->pluck('id')
        ->all();
    expect($deptOnlyIds)->toContain($deptExpenseId)
        ->not->toContain($wideExpenseId);

    // 5. Update expense total (+250 delta) & verify cross-school department guard on update
    $this->withHeaders($headers)
        ->putJson("/api/expenses/{$deptExpenseId}", [
            'total' => 1500,
            'type' => 'Supplies',
            'date' => '2026-12-15',
            'description' => $deptMarker,
            'department_id' => $otherSchoolDept->id,
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['department_id']);

    $this->withHeaders($headers)
        ->putJson("/api/expenses/{$deptExpenseId}", [
            'total' => 1500,
            'type' => 'Supplies',
            'date' => '2026-12-15',
            'description' => $deptMarker . '-UPDATED',
            'department_id' => $dept1->id,
            'payment_method' => 'ccp',
        ])
        ->assertOk();

    $deltaTx = Transaction::withoutGlobalScope('tenant')
        ->where('reference_type', 'expense')
        ->where('reference_id', $deptExpenseId)
        ->where('id', '!=', $ledgerDept->id)
        ->firstOrFail();
    expect((float) $deltaTx->amount)->toBe(250.0)
        ->and($deltaTx->direction)->toBe('out');

    // 6. Unified Transaction Ledger filtering + UTF-8 BOM CSV export
    $ledgerRes = $this->withHeaders($headers)
        ->getJson("/api/ledger/transactions?direction=out&type=expense&payment_method=ccp&department_id={$dept1->id}&search={$deptMarker}")
        ->assertOk();
    expect($ledgerRes->json('summary.count'))->toBeGreaterThanOrEqual(2);

    $exportRes = $this->withHeaders($headers)
        ->get("/api/ledger/transactions/export?direction=out&type=expense&payment_method=ccp&search={$deptMarker}")
        ->assertOk();
    expect(strtolower((string) $exportRes->headers->get('content-type')))->toContain('text/csv');
    $csvContent = $exportRes->streamedContent();
    expect(str_starts_with($csvContent, "\xEF\xBB\xBF"))->toBeTrue()
        ->and($csvContent)->toContain($deptMarker);

    // 7. Delete expense -> 204 + expense_reversal (in) ledger transaction
    $this->withHeaders($headers)
        ->deleteJson("/api/expenses/{$deptExpenseId}")
        ->assertNoContent();

    expect(Expense::withoutGlobalScope('tenant')->find($deptExpenseId))->toBeNull();
    $reversalTx = Transaction::withoutGlobalScope('tenant')
        ->where('reference_type', 'expense')
        ->where('reference_id', $deptExpenseId)
        ->where('type', 'expense_reversal')
        ->firstOrFail();
    expect($reversalTx->direction)->toBe('in')
        ->and((float) $reversalTx->amount)->toBe(1500.0);
});

test('teacher payouts honor passed periods, discount bearer, exclusion status, 409 double-pay guard, CSV export, and void reversal', function () {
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

    // Create an isolated teacher via API so existing seeded checkouts don't affect exact math
    $teacherEmail = 'salima.payout.' . Str::lower(Str::random(5)) . '@niro.test';
    $teacherUserRes = $this->withHeaders($headers)
        ->postJson('/api/users', [
            'role' => 'teacher',
            'firstname' => 'Salima',
            'lastname' => 'PayoutSpec',
            'email' => $teacherEmail,
            'birthdate' => '1990-04-12',
            'birthplace' => 'Algiers',
            'address' => 'Hydra',
            'gender' => 'female',
            'phone_numbers' => ['0555887766'],
            'percentage' => 50,
            'modules' => ['physics'],
            'levels' => [$level->education],
        ])
        ->assertCreated();
    $teacher = Teacher::where('user_id', $teacherUserRes->json('id'))->firstOrFail();

    // Group on month 2 (so month 1 is PASSED, month 2 is IN PROGRESS), 50% cut
    $groupRes = $this->withHeaders($headers)
        ->postJson('/api/groups', [
            'name' => 'Payout Physics Spec',
            'teacher_id' => $teacher->id,
            'level_id' => $level->id,
            'department_id' => $dept1->id,
            'type' => 'normal',
            'module' => 'physics',
            'capacity' => 25,
            'nb_session' => 4,
            'price_per_month' => 4000,
            'teacher_cut_type' => 'percentage',
            'percentage' => 50,
            'billing_interval' => 'monthly',
        ])
        ->assertOk();
    $group = Group::withoutGlobalScope('tenant')->findOrFail($groupRes->json('id'));
    $group->forceFill(['current_month' => 2])->save();

    $students = Student::whereHas('user', fn ($q) => $q->where('school_id', $school1->id))
        ->take(5)
        ->get()
        ->values();
    while ($students->count() < 5) {
        $idx = $students->count() + 1;
        $sRes = $this->withHeaders($headers)
            ->postJson('/api/users', [
                'role' => 'student',
                'firstname' => 'SpecStudent' . $idx,
                'lastname' => 'Finance',
                'email' => 'spec.student.' . $idx . '.' . Str::lower(Str::random(5)) . '@niro.test',
                'birthdate' => '2009-01-10',
                'birthplace' => 'Algiers',
                'address' => 'Hydra',
                'gender' => 'female',
                'phone_numbers' => ['055511000' . $idx],
                'level_id' => $level->id,
            ])
            ->assertOk();
        $students->push(Student::findOrFail($sRes->json('id')));
    }

    // Checkout A (passed month 1, normal full pay 4000 -> share 2000)
    Checkout::create([
        'student_id' => $students[0]->id,
        'group_id' => $group->id,
        'school_id' => $school1->id,
        'department_id' => $dept1->id,
        'user_id' => $school1Admin->id,
        'month' => 1,
        'price' => 4000,
        'discount' => 0,
        'discount_bearer' => 'both',
        'exclusion_status' => 'none',
        'paid_price' => 4000,
        'teacher_cut_type' => 'percentage',
        'teacher_percentage' => 50,
    ]);

    // Checkout B (passed month 1, school-absorbed discount 1000, paid 3000 -> share 50% of 4000 = 2000)
    Checkout::create([
        'student_id' => $students[1]->id,
        'group_id' => $group->id,
        'school_id' => $school1->id,
        'department_id' => $dept1->id,
        'user_id' => $school1Admin->id,
        'month' => 1,
        'price' => 4000,
        'discount' => 1000,
        'discount_bearer' => 'school',
        'discount_reason' => 'Scholarship covered by school',
        'exclusion_status' => 'none',
        'paid_price' => 3000,
        'teacher_cut_type' => 'percentage',
        'teacher_percentage' => 50,
    ]);

    // Checkout C (passed month 1, teacher-absorbed discount 500, paid 3500 -> share 2000 - 500 = 1500)
    Checkout::create([
        'student_id' => $students[2]->id,
        'group_id' => $group->id,
        'school_id' => $school1->id,
        'department_id' => $dept1->id,
        'user_id' => $school1Admin->id,
        'month' => 1,
        'price' => 4000,
        'discount' => 500,
        'discount_bearer' => 'teacher',
        'discount_reason' => 'Teacher agreed discount',
        'exclusion_status' => 'none',
        'paid_price' => 3500,
        'teacher_cut_type' => 'percentage',
        'teacher_percentage' => 50,
    ]);

    // Checkout D (passed month 1, teacher_excluded -> share 0)
    Checkout::create([
        'student_id' => $students[3]->id,
        'group_id' => $group->id,
        'school_id' => $school1->id,
        'department_id' => $dept1->id,
        'user_id' => $school1Admin->id,
        'month' => 1,
        'price' => 4000,
        'discount' => 0,
        'discount_bearer' => 'both',
        'exclusion_status' => 'teacher_excluded',
        'paid_price' => 4000,
        'teacher_cut_type' => 'percentage',
        'teacher_percentage' => 50,
    ]);

    // Checkout E (in-progress month 2 == current_month, paid 4000 -> share 2000 in progress)
    Checkout::create([
        'student_id' => $students[4]->id,
        'group_id' => $group->id,
        'school_id' => $school1->id,
        'department_id' => $dept1->id,
        'user_id' => $school1Admin->id,
        'month' => 2,
        'price' => 4000,
        'discount' => 0,
        'discount_bearer' => 'both',
        'exclusion_status' => 'none',
        'paid_price' => 4000,
        'teacher_cut_type' => 'percentage',
        'teacher_percentage' => 50,
    ]);

    // 1. Preview with only_passed_periods=1 -> 2000 + 2000 + 1500 = 5500 (month 2 excluded)
    $passedPreview = $this->withHeaders($headers)
        ->getJson("/api/payouts/preview?category=group_teacher&teacher_id={$teacher->id}&only_passed_periods=1")
        ->assertOk()
        ->json('data.0');
    expect((float) $passedPreview['passed_unpaid_balance'])->toBe(5500.0)
        ->and(count($passedPreview['unpaid_items']))->toBe(3)
        ->and((int) ($passedPreview['case_breakdown']['teacher_excluded'] ?? 0))->toBe(1);

    // 2. Preview with only_passed_periods=0 -> 5500 passed + 2000 in progress = 7500 total
    $allPreview = $this->withHeaders($headers)
        ->getJson("/api/payouts/preview?category=group_teacher&teacher_id={$teacher->id}&only_passed_periods=0")
        ->assertOk()
        ->json('data.0');
    expect((float) $allPreview['unpaid_balance'])->toBe(7500.0)
        ->and((float) $allPreview['in_progress_balance'])->toBe(2000.0)
        ->and(count($allPreview['unpaid_items']))->toBe(4);

    // 3. Settle passed items (5500 DZD via bank_transfer)
    $settlePayload = [
        'category' => 'group_teacher',
        'recipient_key' => $passedPreview['recipient_key'],
        'recipient_type' => 'teacher',
        'recipient_teacher_id' => $teacher->id,
        'recipient_name' => $passedPreview['recipient_name'],
        'department_id' => $dept1->id,
        'payment_method' => 'bank_transfer',
        'notes' => 'Passed month 1 settlement',
        'items' => $passedPreview['unpaid_items'],
    ];

    $settleRes = $this->withHeaders($headers)
        ->postJson('/api/payouts/settle', $settlePayload)
        ->assertCreated();
    $payoutId = $settleRes->json('payout.id');
    $referenceCode = $settleRes->json('payout.reference_code');
    expect((float) $settleRes->json('payout.payout_amount'))->toBe(5500.0)
        ->and($settleRes->json('payout.status'))->toBe('paid');

    $payoutTx = Transaction::withoutGlobalScope('tenant')
        ->where('school_id', $school1->id)
        ->where('reference_type', 'payout')
        ->where('reference_id', $payoutId)
        ->where('type', 'teacher_payout')
        ->firstOrFail();
    expect($payoutTx->direction)->toBe('out')
        ->and((float) $payoutTx->amount)->toBe(5500.0);

    // 4. Double-pay guard returns 409 Conflict
    $this->withHeaders($headers)
        ->postJson('/api/payouts/settle', $settlePayload)
        ->assertStatus(409);

    // 5. Export payouts CSV (UTF-8 BOM + reference_code)
    $payoutExportRes = $this->withHeaders($headers)
        ->get("/api/payouts/export?category=group_teacher&teacher_id={$teacher->id}")
        ->assertOk();
    expect(strtolower((string) $payoutExportRes->headers->get('content-type')))->toContain('text/csv');
    $payoutCsv = $payoutExportRes->streamedContent();
    expect(str_starts_with($payoutCsv, "\xEF\xBB\xBF"))->toBeTrue()
        ->and($payoutCsv)->toContain($referenceCode);

    // 6. Void payout -> 200, releases PayoutItem locks, creates payout_reversal (in), second void -> 422
    $this->withHeaders($headers)
        ->postJson("/api/payouts/{$payoutId}/void")
        ->assertOk()
        ->assertJsonPath('payout.status', 'voided');

    expect(Payout::findOrFail($payoutId)->status)->toBe('voided')
        ->and(PayoutItem::where('payout_id', $payoutId)->count())->toBe(0);

    $reversalTx = Transaction::withoutGlobalScope('tenant')
        ->where('reference_type', 'payout')
        ->where('reference_id', $payoutId)
        ->where('type', 'payout_reversal')
        ->firstOrFail();
    expect($reversalTx->direction)->toBe('in')
        ->and((float) $reversalTx->amount)->toBe(5500.0);

    // Passed unpaid balance is restored to 5500
    $restoredPreview = $this->withHeaders($headers)
        ->getJson("/api/payouts/preview?category=group_teacher&teacher_id={$teacher->id}&only_passed_periods=1")
        ->assertOk()
        ->json('data.0');
    expect((float) $restoredPreview['passed_unpaid_balance'])->toBe(5500.0);

    // Second void returns 422
    $this->withHeaders($headers)
        ->postJson("/api/payouts/{$payoutId}/void")
        ->assertStatus(422);
});
