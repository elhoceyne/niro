<?php

use App\Models\Annex;
use App\Models\Checkout;
use App\Models\Group;
use App\Models\Level;
use App\Models\School;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

function makeTestSchool(string $name, string $slug, User $owner): School
{
    return School::create([
        'owner_id' => $owner->id,
        'name' => $name,
        'slug' => $slug,
        'plan' => 'enterprise',
        'status' => 'active',
        'max_departments' => 20,
    ]);
}

test('same student email can be enrolled across multiple schools with one global User and Student row', function () {
    $admin = User::create([
        'role' => 'admin',
        'firstname' => 'Super',
        'lastname' => 'Admin',
        'email' => 'super@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1990-01-01',
        'birthplace' => 'Algiers',
    ]);

    $schoolA = makeTestSchool('School Alpha', 'school-alpha', $admin);
    $schoolB = makeTestSchool('School Beta', 'school-beta', $admin);
    $schoolC = makeTestSchool('School Gamma', 'school-gamma', $admin);

    $levelA = Level::withoutGlobalScope('tenant')->create([
        'school_id' => $schoolA->id,
        'education' => 'High School',
        'year' => 3,
        'specialty' => 'Math',
    ]);
    $levelB = Level::withoutGlobalScope('tenant')->create([
        'school_id' => $schoolB->id,
        'education' => 'Academy',
        'year' => 1,
        'specialty' => 'English',
    ]);

    Passport::actingAs($admin, [], 'api');

    $studentPayload = [
        'firstname' => 'Yasmine',
        'lastname' => 'Kaddour',
        'email' => 'yasmine.shared@example.com',
        'address' => '12 Rue Didouche',
        'birthdate' => '2006-05-14',
        'birthplace' => 'Algiers',
        'gender' => 'female',
        'role' => 'student',
        'phone_numbers' => ['0555112233'],
    ];

    // 1. Register Yasmine inside School Alpha
    $resA = $this->withHeaders(['X-School-Id' => $schoolA->id])
        ->postJson('/api/users', array_merge($studentPayload, ['level_id' => $levelA->id]))
        ->assertSuccessful();

    // 2. Register the SAME student email inside School Beta (no duplication!)
    $resB = $this->withHeaders(['X-School-Id' => $schoolB->id])
        ->postJson('/api/users', array_merge($studentPayload, ['level_id' => $levelB->id]))
        ->assertSuccessful();

    $userCount = User::where('email', 'yasmine.shared@example.com')->count();
    $user = User::where('email', 'yasmine.shared@example.com')->firstOrFail();
    $studentCount = Student::where('user_id', $user->id)->count();
    $student = Student::where('user_id', $user->id)->firstOrFail();

    expect($userCount)->toBe(1);
    expect($studentCount)->toBe(1);
    expect($resA->json('id'))->toBe($student->id);
    expect($resB->json('id'))->toBe($student->id);

    expect(DB::table('school_user')->where('user_id', $user->id)->count())->toBe(2);

    // 3. Re-registering inside School Beta rejects as duplicate in this school
    $this->withHeaders(['X-School-Id' => $schoolB->id])
        ->postJson('/api/users', array_merge($studentPayload, ['level_id' => $levelB->id]))
        ->assertStatus(422);

    // 4. Listing /api/students is scoped per school
    $this->withHeaders(['X-School-Id' => $schoolA->id])
        ->getJson('/api/students')
        ->assertOk()
        ->assertJsonFragment(['email' => 'yasmine.shared@example.com']);

    $this->withHeaders(['X-School-Id' => $schoolB->id])
        ->getJson('/api/students')
        ->assertOk()
        ->assertJsonFragment(['email' => 'yasmine.shared@example.com']);

    $this->withHeaders(['X-School-Id' => $schoolC->id])
        ->getJson('/api/students')
        ->assertOk()
        ->assertJsonMissing(['email' => 'yasmine.shared@example.com']);

    // 5. School A academic records NEVER leak into School B's student view
    $teacherUserA = User::create([
        'role' => 'teacher',
        'firstname' => 'Teacher',
        'lastname' => 'Alpha',
        'email' => 'teacher.alpha@example.com',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1988-01-01',
        'birthplace' => 'Algiers',
        'school_id' => $schoolA->id,
    ]);
    $teacherA = new Teacher(['modules' => 'Math', 'levels' => '3AS', 'percentage' => 50]);
    $teacherUserA->teacher()->save($teacherA);

    Annex::updateOrCreate(['annex' => 'School Alpha'], []);

    $groupA = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $schoolA->id,
        'teacher_id' => $teacherA->id,
        'level_id' => $levelA->id,
        'annex' => 'School Alpha',
        'name' => 'Alpha Top Group',
        'module' => 'Mathematics',
        'type' => 'school',
        'capacity' => 25,
        'percentage' => 50,
        'price_per_month' => 3000,
        'nb_session' => 4,
        'current_nb_session' => 1,
        'current_month' => 1,
    ]);

    $student->groups()->attach($groupA->id, ['status' => 'active', 'debt' => 3000]);
    Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $schoolA->id,
        'student_id' => $student->id,
        'group_id' => $groupA->id,
        'price' => 3000,
        'discount' => 0,
        'month' => 1,
        'teacher_percentage' => 50,
        'nb_session' => 4,
    ]);

    $showA = $this->withHeaders(['X-School-Id' => $schoolA->id])
        ->getJson("/api/students/{$student->id}?include=full")
        ->assertOk();
    expect(collect($showA->json('groups'))->pluck('name')->all())->toContain('Alpha Top Group');

    $showB = $this->withHeaders(['X-School-Id' => $schoolB->id])
        ->getJson("/api/students/{$student->id}?include=full")
        ->assertOk();
    expect($showB->json('groups'))->toBe([]);
    expect($showB->json('checkouts'))->toBe([]);

    // 6. Deleting School Beta preserves global User/Student and School Alpha membership
    $this->deleteJson("/api/schools/{$schoolB->id}")->assertOk();

    expect(User::where('id', $user->id)->exists())->toBeTrue();
    expect(Student::where('id', $student->id)->exists())->toBeTrue();
    expect(DB::table('school_user')->where('user_id', $user->id)->where('school_id', $schoolA->id)->exists())->toBeTrue();
});
