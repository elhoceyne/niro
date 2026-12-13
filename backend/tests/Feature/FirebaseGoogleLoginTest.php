<?php

use App\Models\Student;
use App\Models\User;
use App\Models\Wallet;
use App\Services\FirebaseTokenVerifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Passport\ClientRepository;

uses(RefreshDatabase::class);

function seedPersonalAccessClient(): void
{
    app(ClientRepository::class)->createPersonalAccessGrantClient('Niro Personal Access Client');
}

test('firebase google login requires id_token', function () {
    $this->postJson('/api/auth/firebase/google', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['id_token']);
});

test('firebase google login rejects malformed or invalid id_token with 401', function () {
    $this->postJson('/api/auth/firebase/google', [
        'id_token' => 'not-a-valid-jwt',
    ])
        ->assertStatus(401)
        ->assertJsonStructure(['message']);
});

test('firebase google login signs in existing user, marks email verified, and returns passport token', function () {
    seedPersonalAccessClient();

    $existingUser = User::create([
        'firstname' => 'Amine',
        'lastname' => 'Khelifi',
        'birthplace' => 'Oran',
        'birthdate' => '2002-04-12',
        'gender' => 'male',
        'email' => 'amine@example.com',
        'password' => Hash::make('secret123'),
        'role' => 'student',
    ]);

    $this->mock(FirebaseTokenVerifier::class, function ($mock) {
        $mock->shouldReceive('verifyIdToken')
            ->once()
            ->with('valid-firebase-token')
            ->andReturn([
                'uid' => 'firebase-uid-123',
                'email' => 'amine@example.com',
                'email_verified' => true,
                'name' => 'Amine Khelifi',
                'picture' => null,
            ]);
    });

    $response = $this->postJson('/api/auth/firebase/google', [
        'id_token' => 'valid-firebase-token',
        'location' => '36.75,3.05',
    ]);

    $response->assertOk()
        ->assertJsonPath('id', $existingUser->id)
        ->assertJsonPath('verified', true)
        ->assertJsonPath('user.email', 'amine@example.com')
        ->assertJsonStructure([
            'id',
            'role',
            'verified',
            'token',
            'access_token_id',
            'user' => ['id', 'firstname', 'lastname', 'email', 'role', 'verified', 'wallet'],
        ]);

    $existingUser->refresh();
    expect($existingUser->hasVerifiedEmail())->toBeTrue();
    expect(Wallet::where('user_id', $existingUser->id)->exists())->toBeTrue();
    expect($existingUser->activities()->where('details', 'google_login')->exists())->toBeTrue();
});

test('firebase google login auto-provisions verified student user on first sign-in', function () {
    seedPersonalAccessClient();

    $this->mock(FirebaseTokenVerifier::class, function ($mock) {
        $mock->shouldReceive('verifyIdToken')
            ->once()
            ->with('new-user-firebase-token')
            ->andReturn([
                'uid' => 'firebase-uid-999',
                'email' => 'sara.benali@example.com',
                'email_verified' => true,
                'name' => 'Sara Benali',
                'picture' => null,
            ]);
    });

    $response = $this->postJson('/api/auth/firebase/google', [
        'id_token' => 'new-user-firebase-token',
    ]);

    $response->assertOk()
        ->assertJsonPath('role', 'student')
        ->assertJsonPath('verified', true)
        ->assertJsonPath('user.firstname', 'Sara')
        ->assertJsonPath('user.lastname', 'Benali')
        ->assertJsonPath('user.email', 'sara.benali@example.com')
        ->assertJsonStructure(['token', 'access_token_id']);

    $createdUser = User::where('email', 'sara.benali@example.com')->first();
    expect($createdUser)->not->toBeNull();
    expect($createdUser->hasVerifiedEmail())->toBeTrue();
    expect(Student::where('user_id', $createdUser->id)->exists())->toBeTrue();
    expect(Wallet::where('user_id', $createdUser->id)->exists())->toBeTrue();
});
