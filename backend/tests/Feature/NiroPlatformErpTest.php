<?php

use App\Models\NiroEmployeeSchool;
use App\Models\NiroSubscriptionPlan;
use App\Models\NiroSystemExpense;
use App\Models\Permission;
use App\Models\School;
use App\Models\Transaction;
use App\Models\User;
use App\Models\Wallet;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Passport\ClientRepository;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

function setupNiroErpFixture(): array
{
    app(ClientRepository::class)->createPersonalAccessGrantClient('Niro Personal Access Client');

    $admin = User::create([
        'role' => 'admin',
        'firstname' => 'Super',
        'lastname' => 'Niro',
        'email' => 'super.niro.erp@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1988-01-01',
        'birthplace' => 'Algiers',
    ]);
    $admin->forceFill(['email_verified_at' => now()])->save();

    $ownerA = User::create([
        'role' => 'employee',
        'firstname' => 'Owner',
        'lastname' => 'Alpha',
        'email' => 'owner.erp.a@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1989-01-01',
        'birthplace' => 'Algiers',
    ]);
    $ownerA->forceFill(['email_verified_at' => now()])->save();

    $schoolA = School::create([
        'owner_id' => $ownerA->id,
        'name' => 'Alpha Academy ERP',
        'slug' => 'alpha-academy-erp',
        'plan' => 'pro',
        'status' => 'active',
        'max_departments' => 3,
        'max_students' => 500,
    ]);
    $ownerA->update(['school_id' => $schoolA->id]);

    $schoolB = School::create([
        'owner_id' => $admin->id,
        'name' => 'Beta Institute ERP',
        'slug' => 'beta-institute-erp',
        'plan' => 'starter',
        'status' => 'active',
        'max_departments' => 1,
        'max_students' => 150,
    ]);

    return compact('admin', 'ownerA', 'schoolA', 'schoolB');
}

test('niro platform ERP manages subscription plans lifecycle and blocks deleting plans used by active schools', function () {
    $ctx = setupNiroErpFixture();
    Passport::actingAs($ctx['admin'], [], 'api');

    // Seeded 'pro' plan is already used by schoolA; test custom plan lifecycle
    $proPlan = NiroSubscriptionPlan::query()->where('code', 'pro')->firstOrFail();

    $unusedPlan = $this->postJson('/api/saas/platform/plans', [
        'code' => 'archive_tier',
        'name' => 'Temporary Tier',
        'monthly_price' => 10000,
        'annual_discount_percent' => 10,
    ])->assertCreated();
    expect((int) $unusedPlan->json('plan.annual_price'))->toBe(108000);

    // Update unused plan & toggle is_active
    $this->putJson("/api/saas/platform/plans/{$unusedPlan->json('plan.id')}", [
        'name' => 'Temporary Tier v2',
        'is_active' => false,
    ])->assertOk()->assertJsonPath('plan.is_active', false);

    // Deleting a plan in use by schoolA ('pro') must return 422
    $this->deleteJson("/api/saas/platform/plans/{$proPlan->id}")
        ->assertStatus(422);

    // Deleting unused plan returns 200
    $this->deleteJson("/api/saas/platform/plans/{$unusedPlan->json('plan.id')}")
        ->assertOk();
});

test('niro platform wallet supports deposits/withdrawals and recurring salary/expense tracking with ledger audit', function () {
    $ctx = setupNiroErpFixture();
    Passport::actingAs($ctx['admin'], [], 'api');

    // Wallet deposit + insufficient withdrawal guard + valid withdrawal
    $dep = $this->postJson('/api/saas/platform/wallet/adjust', [
        'direction' => 'in',
        'amount' => 100000,
        'payment_method' => 'bank_transfer',
        'notes' => 'Initial operating capital',
    ])->assertCreated();
    expect((int) $dep->json('wallet.balance'))->toBe(100000);

    $this->postJson('/api/saas/platform/wallet/adjust', [
        'direction' => 'out',
        'amount' => 250000,
    ])->assertStatus(422);

    $wd = $this->postJson('/api/saas/platform/wallet/adjust', [
        'direction' => 'out',
        'amount' => 20000,
        'payment_method' => 'ccp',
        'notes' => 'Owner dividend draw',
    ])->assertCreated();
    expect((int) $wd->json('wallet.balance'))->toBe(80000);

    // Create a pending recurring monthly salary expense and a second disposable expense
    $empRes = $this->postJson('/api/saas/platform/employees', [
        'firstname' => 'Sami',
        'lastname' => 'Finance',
        'email' => 'sami.niro@niro.test',
        'password' => 'secret123',
        'permissions' => ['saas_clients'],
        'assigned_school_ids' => [$ctx['schoolA']->id],
    ])->assertCreated();

    $salaryExp = $this->postJson('/api/saas/platform/expenses', [
        'title' => 'December Salary - Sami',
        'category' => 'salary',
        'recurrence' => 'monthly',
        'amount' => 30000,
        'due_date' => now()->toDateString(),
        'status' => 'pending',
        'employee_user_id' => $empRes->json('employee.id'),
    ])->assertCreated();

    $tempExp = $this->postJson('/api/saas/platform/expenses', [
        'title' => 'Mistyped Domain Invoice',
        'category' => 'operations',
        'recurrence' => 'one_time',
        'amount' => 5000,
        'due_date' => now()->toDateString(),
        'status' => 'pending',
    ])->assertCreated();

    // Update & delete pending expense
    $this->putJson("/api/saas/platform/expenses/{$tempExp->json('expense.id')}", [
        'amount' => 6000,
    ])->assertOk()->assertJsonPath('expense.amount', 6000);
    $this->deleteJson("/api/saas/platform/expenses/{$tempExp->json('expense.id')}")->assertOk();

    // Pay salary expense -> debits wallet from 80000 -> 50000 and blocks subsequent edit/delete (422)
    $this->postJson("/api/saas/platform/expenses/{$salaryExp->json('expense.id')}/pay", [
        'payment_method' => 'bank_transfer',
    ])->assertOk()->assertJsonPath('expense.status', 'paid');

    $this->putJson("/api/saas/platform/expenses/{$salaryExp->json('expense.id')}", ['amount' => 1])
        ->assertStatus(422);
    $this->deleteJson("/api/saas/platform/expenses/{$salaryExp->json('expense.id')}")
        ->assertStatus(422);

    $fin = $this->getJson('/api/saas/platform/financials')->assertOk();
    expect((int) $fin->json('summary.platform_wallet_balance'))->toBe(50000)
        ->and((float) $fin->json('summary.paid_expenses'))->toBe(30000.0)
        ->and((float) $fin->json('summary.recurring_monthly_salaries'))->toBe(30000.0)
        ->and(count($fin->json('charts.monthly_cashflow')))->toBe(6);
});

test('niro platform employee has strict per-permission RBAC and assigned-client scoping across ERP & Global Hub', function () {
    $ctx = setupNiroErpFixture();
    Passport::actingAs($ctx['admin'], [], 'api');

    // Seed subscription revenue on BOTH schoolA (50k) and schoolB (90k) and an internal expense (40k)
    $this->postJson('/api/saas/subscriptions/record', [
        'school_id' => $ctx['schoolA']->id,
        'plan' => 'pro',
        'billing_cycle' => 'monthly',
        'amount' => 50000,
        'payment_method' => 'bank_transfer',
    ])->assertCreated();

    $this->postJson('/api/saas/subscriptions/record', [
        'school_id' => $ctx['schoolB']->id,
        'plan' => 'starter',
        'billing_cycle' => 'monthly',
        'amount' => 90000,
        'payment_method' => 'cash',
    ])->assertCreated();

    $this->postJson('/api/saas/platform/expenses', [
        'title' => 'Confidential Executive Bonus',
        'category' => 'salary',
        'recurrence' => 'monthly',
        'amount' => 40000,
        'due_date' => now()->toDateString(),
        'status' => 'paid',
    ])->assertCreated();

    // Create scoped Niro Account Manager with ONLY saas_clients & saas_financials assigned ONLY to schoolA
    $empRes = $this->postJson('/api/saas/platform/employees', [
        'firstname' => 'Rania',
        'lastname' => 'Accounts',
        'email' => 'rania.erp@niro.test',
        'password' => 'secret123',
        'permissions' => ['saas_clients', 'saas_financials'],
        'assigned_school_ids' => [$ctx['schoolA']->id],
    ])->assertCreated();

    // Verify login payload exposes platform_permissions & null school_id
    auth()->shouldUse('web');
    $loginRes = $this->postJson('/api/login', [
        'email' => 'rania.erp@niro.test',
        'password' => 'secret123',
    ])->assertOk();
    expect($loginRes->json('user.school_id'))->toBeNull()
        ->and($loginRes->json('user.platform_permissions'))->toContain('saas_clients');

    $rania = User::findOrFail($empRes->json('employee.id'));
    Passport::actingAs($rania, [], 'api');

    // Allowed endpoints are strictly scoped to schoolA and hide internal expenses
    $fin = $this->getJson('/api/saas/platform/financials')->assertOk();
    expect($fin->json('scope'))->toBe('assigned_clients')
        ->and((float) $fin->json('summary.saas_revenue'))->toBe(50000.0)
        ->and((float) $fin->json('summary.paid_expenses'))->toBe(0.0)
        ->and((int) $fin->json('summary.clients_count'))->toBe(1);

    $clients = $this->getJson('/api/saas/platform/clients')->assertOk();
    $clientIds = collect($clients->json('data'))->pluck('id')->all();
    expect($clientIds)->toEqual([$ctx['schoolA']->id]);

    $overview = $this->getJson('/api/saas/global-overview')->assertOk();
    expect(collect($overview->json('schools'))->pluck('id')->all())->toEqual([$ctx['schoolA']->id]);

    $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->getJson('/api/saas/global-overview')
        ->assertOk();

    $this->withHeaders(['X-School-Id' => $ctx['schoolB']->id])
        ->getJson('/api/saas/global-overview')
        ->assertStatus(403);

    // Can record subscription for assigned schoolA, blocked (403) for unassigned schoolB
    $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->postJson('/api/saas/subscriptions/record', [
            'school_id' => $ctx['schoolA']->id,
            'amount' => 15000,
            'payment_method' => 'ccp',
        ])->assertCreated();

    $this->withHeaders(['X-School-Id' => $ctx['schoolA']->id])
        ->postJson('/api/saas/subscriptions/record', [
            'school_id' => $ctx['schoolB']->id,
            'amount' => 15000,
            'payment_method' => 'ccp',
        ])->assertStatus(403);

    // Blocked (403) from plans, expenses, and employee management
    $this->getJson('/api/saas/platform/plans')->assertStatus(403);
    $this->getJson('/api/saas/platform/expenses')->assertStatus(403);
    $this->getJson('/api/saas/platform/employees')->assertStatus(403);
    $this->putJson("/api/saas/platform/employees/{$ctx['admin']->id}/assignments", ['permissions' => []])->assertStatus(403);

    // Unrelated school admin/employee (ownerA) is blocked (403) from ALL platform ERP endpoints
    Passport::actingAs($ctx['ownerA'], [], 'api');
    $this->getJson('/api/saas/platform/financials')->assertStatus(403);
    $this->getJson('/api/saas/platform/clients')->assertStatus(403);
});
