<?php

use App\Models\Level;
use App\Models\User;
use App\Models\Wallet;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

function makeTestUser(string $role = 'admin'): User
{
    $user = User::create([
        'firstname' => 'Test',
        'lastname' => ucfirst($role),
        'birthplace' => 'Algiers',
        'birthdate' => '1995-01-01',
        'gender' => 'male',
        'email' => uniqid($role . '_') . '@niro.edu',
        'password' => Hash::make('password123'),
        'role' => $role,
    ]);
    $user->email_verified_at = now();
    $user->save();

    Wallet::firstOrCreate(['user_id' => $user->id], ['balance' => 0]);

    return $user;
}

test('auth login validates required credentials with 422', function () {
    $this->postJson('/api/login', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['email', 'password']);
});

test('public register rejects invalid payload and admin privilege escalation with 422', function () {
    $this->postJson('/api/register', [
        'firstname' => 'Test',
        'lastname' => 'User',
        'email' => 'bad-email',
        'password' => '123',
        'role' => 'admin',
    ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['email', 'password', 'role']);
});

test('authenticated endpoints validate form requests cleanly', function () {
    $admin = makeTestUser('admin');
    Passport::actingAs($admin, [], 'api');

    $this->postJson('/api/wallet/add', ['amount' => -50])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['amount']);

    $this->postJson('/api/expenses', ['total' => -10])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['total', 'type', 'date', 'description']);

    $this->postJson('/api/tickets', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['student_id', 'dawarat_id']);

    $this->postJson('/api/products', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['name', 'price', 'qte']);

    $this->postJson('/api/posts', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['title', 'content']);

    $this->postJson('/api/levels', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['education', 'year']);
});

test('bootstrap endpoint returns user and notifications in one call', function () {
    $admin = makeTestUser('admin');
    Passport::actingAs($admin, [], 'api');

    $this->getJson('/api/bootstrap')
        ->assertOk()
        ->assertJsonStructure([
            'user' => ['id', 'email', 'firstname', 'lastname', 'role'],
            'unread_notifications',
            'unread_count',
        ]);
});

test('school options endpoint returns lightweight requested collections', function () {
    $admin = makeTestUser('admin');
    Passport::actingAs($admin, [], 'api');

    Level::create(['education' => 'High School', 'year' => '3AS', 'specialty' => 'Sciences']);

    $this->getJson('/api/school/options?only=levels,teachers,groups,amphitheaters')
        ->assertOk()
        ->assertJsonStructure([
            'levels',
            'teachers',
            'groups',
            'amphitheaters',
        ]);
});

test('statistics overview endpoint returns consolidated financial payload', function () {
    $admin = makeTestUser('admin');
    Passport::actingAs($admin, [], 'api');

    $this->getJson('/api/statistics/overview')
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
});

test('user show supports include=full without crashing', function () {
    $admin = makeTestUser('admin');
    Passport::actingAs($admin, [], 'api');

    $this->getJson("/api/users/{$admin->id}?include=full")
        ->assertOk()
        ->assertJsonPath('id', $admin->id)
        ->assertJsonStructure([
            'id',
            'email',
            'wallet',
            'transactions',
        ]);
});
