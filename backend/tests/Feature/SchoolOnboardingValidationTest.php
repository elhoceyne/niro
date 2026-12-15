<?php

use App\Models\Notification;
use App\Models\School;
use App\Models\Transaction;
use App\Models\User;
use App\Models\Wallet;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Passport\ClientRepository;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

function setupOnboardingSuperAdmin(): User
{
    app(ClientRepository::class)->createPersonalAccessGrantClient('Niro Personal Access Client');

    return User::create([
        'role' => 'admin',
        'firstname' => 'Super',
        'lastname' => 'Niro',
        'email' => 'onboarding-super@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1990-01-01',
        'birthplace' => 'Algiers',
    ]);
}

test('public school registration validates payload, blocks duplicate emails, creates pending school, and notifies super admin', function () {
    $superAdmin = setupOnboardingSuperAdmin();

    // Missing required fields -> 422
    $this->postJson('/api/public/schools/register', [
        'school_name' => 'A',
    ])->assertStatus(422);

    $res = $this->postJson('/api/public/schools/register', [
        'school_name' => 'Future Stem Academy',
        'owner_firstname' => 'Amel',
        'owner_lastname' => 'Zidane',
        'email' => 'amel.stem@niro.test',
        'phone' => '+213550112233',
        'password' => 'secret123',
        'password_confirmation' => 'secret123',
        'plan' => 'elearn',
        'billing_cycle' => 'yearly',
        'notes' => 'Two branches in Algiers',
    ])->assertCreated();

    $schoolId = $res->json('school.id');
    $schoolSlug = $res->json('school.slug');
    expect($res->json('school.status'))->toBe('pending')
        ->and($res->json('school.plan'))->toBe('elearn')
        ->and($res->json('school.billing_cycle'))->toBe('yearly')
        ->and($res->json('school.elearn_enabled'))->toBeTrue();

    // Duplicate email rejected cleanly with 422
    $this->postJson('/api/public/schools/register', [
        'school_name' => 'Another School',
        'owner_firstname' => 'Karim',
        'owner_lastname' => 'Mansouri',
        'email' => 'amel.stem@niro.test',
        'phone' => '+213550445566',
        'password' => 'secret123',
        'password_confirmation' => 'secret123',
        'plan' => 'starter',
    ])->assertStatus(422);

    // Pending school is hidden from public catalog/landing and owner cannot log in yet
    $publicList = $this->getJson('/api/public/schools?perPage=all')->assertOk();
    expect(collect($publicList->json())->pluck('id')->all())->not->toContain($schoolId);

    $this->getJson("/api/public/schools/{$schoolSlug}")->assertNotFound();

    $this->postJson('/api/login', [
        'email' => 'amel.stem@niro.test',
        'password' => 'secret123',
    ])->assertStatus(403)
        ->assertJsonPath('school_status', 'pending');

    expect(
        Notification::where('user_id', $superAdmin->id)
            ->where('type', 'school_registration')
            ->exists()
    )->toBeTrue();
});

test('only super admin can validate schools and approval with payment activates owner, platform wallet, and public visibility', function () {
    $superAdmin = setupOnboardingSuperAdmin();

    $reg = $this->postJson('/api/public/schools/register', [
        'school_name' => 'Ibn Khaldoun Institute',
        'owner_firstname' => 'Yacine',
        'owner_lastname' => 'Khelifa',
        'email' => 'yacine.ik@niro.test',
        'phone' => '+213550223344',
        'password' => 'secret123',
        'password_confirmation' => 'secret123',
        'plan' => 'enterprise',
        'billing_cycle' => 'yearly',
        'max_departments' => 6,
        'max_students' => 1200,
        'enterprise_preferences' => ['sharing' => 'global', 'groups' => 80],
    ])->assertCreated();

    $schoolId = $reg->json('school.id');
    $schoolSlug = $reg->json('school.slug');
    $ownerUser = User::where('email', 'yacine.ik@niro.test')->firstOrFail();

    // Non-admin cannot validate (403)
    Passport::actingAs($ownerUser, [], 'api');
    $this->postJson("/api/schools/{$schoolId}/validate", [
        'decision' => 'approve',
    ])->assertStatus(403);

    // Super Admin approves with initial subscription payment into Platform Wallet
    Passport::actingAs($superAdmin, [], 'api');
    $valRes = $this->postJson("/api/schools/{$schoolId}/validate", [
        'decision' => 'approve',
        'plan' => 'enterprise',
        'billing_cycle' => 'yearly',
        'max_departments' => 8,
        'max_students' => 1500,
        'record_payment' => true,
        'amount' => 480000,
        'payment_method' => 'bank_transfer',
        'applied_discount_percent' => 20,
        'notes' => 'Verified institutional trade register.',
    ])->assertOk();

    expect($valRes->json('school.status'))->toBe('active')
        ->and((int) $valRes->json('school.max_departments'))->toBe(8)
        ->and((int) $valRes->json('school.applied_discount_percent'))->toBe(20);

    $ownerUser->refresh();
    expect($ownerUser->email_verified_at)->not->toBeNull();

    $pw = Wallet::where('user_id', $superAdmin->id)->whereNull('school_id')->first();
    expect($pw)->not->toBeNull()
        ->and((int) $pw->balance)->toBe(480000);

    expect(
        Transaction::where('type', 'saas_subscription')
            ->where('school_id', $schoolId)
            ->where('direction', 'in')
            ->exists()
    )->toBeTrue();

    // Owner can now log in (200) and public school landing is visible (200)
    auth()->shouldUse('web');
    $loginRes = $this->postJson('/api/login', [
        'email' => 'yacine.ik@niro.test',
        'password' => 'secret123',
    ])->assertOk();
    expect($loginRes->json('user.email'))->toBe('yacine.ik@niro.test');

    $this->getJson("/api/public/schools/{$schoolSlug}")->assertOk();

    // Suspend blocks owner login (403) & hides public page (404); Reactivate restores both
    Passport::actingAs($superAdmin, [], 'api');
    $this->postJson("/api/schools/{$schoolId}/validate", ['decision' => 'suspend'])
        ->assertOk()
        ->assertJsonPath('school.status', 'suspended');

    auth()->shouldUse('web');
    $this->postJson('/api/login', [
        'email' => 'yacine.ik@niro.test',
        'password' => 'secret123',
    ])->assertStatus(403)
        ->assertJsonPath('school_status', 'suspended');

    $this->getJson("/api/public/schools/{$schoolSlug}")->assertNotFound();

    Passport::actingAs($superAdmin, [], 'api');
    $this->postJson("/api/schools/{$schoolId}/validate", ['decision' => 'reactivate'])
        ->assertOk()
        ->assertJsonPath('school.status', 'active');

    auth()->shouldUse('web');
    $this->postJson('/api/login', [
        'email' => 'yacine.ik@niro.test',
        'password' => 'secret123',
    ])->assertOk();
});

test('super admin can approve as 14-day trial or reject pending school with clear status gating', function () {
    $superAdmin = setupOnboardingSuperAdmin();

    $trialReg = $this->postJson('/api/public/schools/register', [
        'school_name' => 'Trial Alpha School',
        'owner_firstname' => 'Samir',
        'owner_lastname' => 'Haddad',
        'email' => 'samir.trial@niro.test',
        'phone' => '+213550778899',
        'password' => 'secret123',
        'password_confirmation' => 'secret123',
        'plan' => 'starter',
    ])->assertCreated();

    $rejectReg = $this->postJson('/api/public/schools/register', [
        'school_name' => 'Unverified Fake Org',
        'owner_firstname' => 'Ali',
        'owner_lastname' => 'Test',
        'email' => 'ali.reject@niro.test',
        'phone' => '+213550998877',
        'password' => 'secret123',
        'password_confirmation' => 'secret123',
        'plan' => 'pro',
    ])->assertCreated();

    Passport::actingAs($superAdmin, [], 'api');

    // Trial activation enables login & public landing
    $trialRes = $this->postJson("/api/schools/{$trialReg->json('school.id')}/validate", [
        'decision' => 'trial',
    ])->assertOk();
    expect($trialRes->json('school.status'))->toBe('trial')
        ->and($trialRes->json('school.trial_ends_at'))->not->toBeNull();

    auth()->shouldUse('web');
    $this->postJson('/api/login', [
        'email' => 'samir.trial@niro.test',
        'password' => 'secret123',
    ])->assertOk();
    $this->getJson("/api/public/schools/{$trialReg->json('school.slug')}")->assertOk();

    // Rejection stores status rejected & blocks login with 403
    $rejRes = $this->postJson("/api/schools/{$rejectReg->json('school.id')}/validate", [
        'decision' => 'reject',
        'rejection_reason' => 'Missing legal accreditation document.',
    ])->assertOk();
    expect($rejRes->json('school.status'))->toBe('rejected');

    auth()->shouldUse('web');
    $this->postJson('/api/login', [
        'email' => 'ali.reject@niro.test',
        'password' => 'secret123',
    ])->assertStatus(403)
        ->assertJsonPath('school_status', 'rejected');
});
