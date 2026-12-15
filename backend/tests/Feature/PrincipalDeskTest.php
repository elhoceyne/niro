<?php

use App\Models\Annex;
use App\Models\Checkout;
use App\Models\Department;
use App\Models\Expense;
use App\Models\Group;
use App\Models\Level;
use App\Models\Notification;
use App\Models\Permission;
use App\Models\Presence;
use App\Models\Room;
use App\Models\School;
use App\Models\Session as ScheduleSession;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

function setupPrincipalDeskData(): array
{
    $admin = User::create([
        'role' => 'admin',
        'firstname' => 'Super',
        'lastname' => 'Admin',
        'email' => 'desk-admin@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1990-01-01',
        'birthplace' => 'Algiers',
    ]);

    $school = School::create([
        'owner_id' => $admin->id,
        'name' => 'Desk Test School',
        'slug' => 'desk-test-school',
        'plan' => 'enterprise',
        'status' => 'active',
        'max_departments' => 5,
    ]);

    $otherSchool = School::create([
        'owner_id' => $admin->id,
        'name' => 'Other Isolated School',
        'slug' => 'other-isolated-school',
        'plan' => 'starter',
        'status' => 'active',
    ]);

    $deptMath = Department::create([
        'school_id' => $school->id,
        'name' => 'Math Dept',
        'slug' => 'math-dept',
        'type' => 'school',
        'is_active' => true,
        'sort_order' => 1,
    ]);

    $deptLang = Department::create([
        'school_id' => $school->id,
        'name' => 'Language Dept',
        'slug' => 'language-dept',
        'type' => 'academy',
        'is_active' => true,
        'sort_order' => 2,
    ]);

    $employee = User::create([
        'role' => 'employee',
        'firstname' => 'Rania',
        'lastname' => 'Desk',
        'email' => 'rania-desk@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'female',
        'address' => 'Algiers',
        'birthdate' => '1995-05-05',
        'birthplace' => 'Algiers',
        'school_id' => $school->id,
    ]);
    $school->members()->syncWithoutDetaching([$employee->id => ['role' => 'employee']]);
    Permission::create(['user_id' => $employee->id, 'school_id' => $school->id, 'name' => 'students']);
    Permission::create(['user_id' => $employee->id, 'school_id' => $school->id, 'name' => 'financials']);

    $annex = Annex::firstOrCreate(['annex' => 'Main'], ['annex' => 'Main']);
    $room = Room::firstOrCreate(['name' => 'Room-D1'], ['name' => 'Room-D1']);

    $level1 = Level::withoutGlobalScope('tenant')->create([
        'school_id' => $school->id,
        'department_id' => $deptMath->id,
        'education' => 'High School',
        'year' => 3,
        'specialty' => 'Math',
    ]);

    $teacherUser = User::create([
        'role' => 'teacher',
        'firstname' => 'Farid',
        'lastname' => 'Salhi',
        'email' => 'farid-desk@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1984-01-01',
        'birthplace' => 'Algiers',
        'school_id' => $school->id,
        'department_id' => $deptMath->id,
    ]);
    $teacher = $teacherUser->teacher()->create([
        'percentage' => 50,
        'modules' => 'Algebra',
        'levels' => 'High School',
    ]);

    $studentUser = User::create([
        'role' => 'student',
        'firstname' => 'Lina',
        'lastname' => 'Kaci',
        'email' => 'lina-desk@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'female',
        'address' => 'Algiers',
        'birthdate' => '2007-02-02',
        'birthplace' => 'Algiers',
        'school_id' => $school->id,
        'department_id' => $deptMath->id,
    ]);
    $student = Student::forceCreate([
        'user_id' => $studentUser->id,
        'level_id' => $level1->id,
    ]);

    $otherStudentUser = User::create([
        'role' => 'student',
        'firstname' => 'Other',
        'lastname' => 'Student',
        'email' => 'other-desk@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Oran',
        'birthdate' => '2007-03-03',
        'birthplace' => 'Oran',
        'school_id' => $otherSchool->id,
    ]);
    $otherStudent = Student::forceCreate(['user_id' => $otherStudentUser->id]);

    $todayStr = now()->format('Y-m-d');

    $group = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $school->id,
        'department_id' => $deptMath->id,
        'level_id' => $level1->id,
        'teacher_id' => $teacher->id,
        'annex' => $annex->annex,
        'name' => 'Math Cohort 1',
        'type' => 'normal',
        'module' => 'Algebra',
        'capacity' => 25,
        'price_per_month' => 4000,
        'percentage' => 50,
        'teacher_cut_type' => 'percentage',
        'nb_session' => 4,
    ]);
    $group->students()->attach($student->id, ['debt' => 1500, 'nb_session' => 3, 'status' => 'active']);

    $session = ScheduleSession::create([
        'group_id' => $group->id,
        'classroom' => $room->name,
        'status' => 'normal',
        'starts_at' => now()->setTime(10, 0),
        'ends_at' => now()->setTime(12, 0),
        'repeating' => 'weekly',
        'type' => 'normal',
    ]);

    Checkout::withoutGlobalScope('tenant')->create([
        'school_id' => $school->id,
        'student_id' => $student->id,
        'group_id' => $group->id,
        'month' => 1,
        'nb_session' => 4,
        'price' => 4000,
        'discount' => 0,
        'paid_price' => 2500,
        'status' => 'paying',
        'teacher_percentage' => 50,
        'teacher_cut_type' => 'percentage',
    ]);

    $presence = Presence::forceCreate([
        'group_id' => $group->id,
        'session_id' => $session->id,
        'month' => 1,
        'session_number' => 1,
        'status' => 'started',
        'type' => 'normal',
        'starts_at' => now()->setTime(10, 0),
        'ends_at' => now()->setTime(12, 0),
    ]);
    $student->presences()->attach($presence->id, ['status' => 'present', 'type' => 'normal']);

    // Employee records 900 DZD in Math Dept; Admin records 2100 DZD in Math Dept and 500 DZD in Lang Dept
    Expense::withoutGlobalScope('tenant')->create([
        'school_id' => $school->id,
        'department_id' => $deptMath->id,
        'user_id' => $employee->id,
        'total' => 900,
        'type' => 'supplies',
        'date' => $todayStr,
        'description' => 'Markers',
    ]);
    Expense::withoutGlobalScope('tenant')->create([
        'school_id' => $school->id,
        'department_id' => $deptMath->id,
        'user_id' => $admin->id,
        'total' => 2100,
        'type' => 'utilities',
        'date' => $todayStr,
        'description' => 'Room power',
    ]);
    Expense::withoutGlobalScope('tenant')->create([
        'school_id' => $school->id,
        'department_id' => $deptLang->id,
        'user_id' => $admin->id,
        'total' => 500,
        'type' => 'supplies',
        'date' => $todayStr,
        'description' => 'Books',
    ]);

    return compact(
        'admin',
        'school',
        'otherSchool',
        'deptMath',
        'deptLang',
        'employee',
        'level1',
        'teacher',
        'student',
        'otherStudent',
        'studentUser',
        'group',
        'session',
        'todayStr'
    );
}

test('principal desk overview enforces role access, scopes day sessions & planned payouts, and differentiates employee vs department expenses', function () {
    $ctx = setupPrincipalDeskData();

    // Student cannot access Principal Desk
    Passport::actingAs($ctx['studentUser'], [], 'api');
    $this->withHeaders(['X-School-Id' => $ctx['school']->id])
        ->getJson('/api/principal-desk/overview')
        ->assertStatus(403);

    // Employee sees ONLY their own today expenses (900 DZD)
    Passport::actingAs($ctx['employee'], [], 'api');
    $empRes = $this->withHeaders(['X-School-Id' => $ctx['school']->id])
        ->getJson("/api/principal-desk/overview?date={$ctx['todayStr']}&department_id={$ctx['deptMath']->id}");
    $empRes->assertStatus(200);
    expect($empRes->json('today_expenses.scope'))->toBe('employee');
    expect((float) $empRes->json('today_expenses.display_total'))->toBe(900.0);
    expect($empRes->json('permissions'))->toEqualCanonicalizing(['students', 'financials']);

    // Admin sees global department today expenses (900 + 2100 = 3000 DZD in Math Dept)
    Passport::actingAs($ctx['admin'], [], 'api');
    $admRes = $this->withHeaders(['X-School-Id' => $ctx['school']->id])
        ->getJson("/api/principal-desk/overview?date={$ctx['todayStr']}&department_id={$ctx['deptMath']->id}&level_id={$ctx['level1']->id}");
    $admRes->assertStatus(200);
    expect($admRes->json('today_expenses.scope'))->toBe('school_department');
    expect((float) $admRes->json('today_expenses.display_total'))->toBe(3000.0);
    expect($admRes->json('day_sessions'))->toHaveCount(1);
    expect((int) $admRes->json('day_sessions.0.present_count'))->toBe(1);
    expect($admRes->json('calendar_days.' . $ctx['todayStr'] . '.sessions'))->toBe(1);
    expect((float) $admRes->json('teachers.0.planned_next_payout'))->toBe(1250.0);
});

test('principal desk student summary and teacher notification respect school boundaries', function () {
    $ctx = setupPrincipalDeskData();
    Passport::actingAs($ctx['admin'], [], 'api');

    // Student 360 summary returns wallet, group attendance/debt, monthly breakdown & checkouts
    $sumRes = $this->withHeaders(['X-School-Id' => $ctx['school']->id])
        ->getJson("/api/principal-desk/students/{$ctx['student']->id}/summary");
    $sumRes->assertStatus(200);
    expect($sumRes->json('payment_summary.status'))->toBe('partial');
    expect((float) $sumRes->json('payment_summary.total_paid'))->toBe(2500.0);
    expect($sumRes->json('groups.0.attendance_present'))->toBe(1);
    expect($sumRes->json('monthly_payments.0.month'))->toBe(1);

    // Cross-school student summary is forbidden (403)
    $this->withHeaders(['X-School-Id' => $ctx['school']->id])
        ->getJson("/api/principal-desk/students/{$ctx['otherStudent']->id}/summary")
        ->assertStatus(403);

    // Teacher schedule change notification persists in DB
    $notifyRes = $this->withHeaders(['X-School-Id' => $ctx['school']->id])
        ->postJson("/api/principal-desk/teachers/{$ctx['teacher']->id}/notify", [
            'title' => 'Room Change',
            'content' => 'Moved to Room-D2 at 10:00',
            'type' => 'schedule_change',
        ]);
    $notifyRes->assertStatus(201);
    expect(Notification::where('user_id', $ctx['teacher']->user_id)->count())->toBe(1);
});

test('principal desk ignores negative legacy inflows in cash_in_today and students index hydrates groups and checkouts', function () {
    $ctx = setupPrincipalDeskData();
    Passport::actingAs($ctx['admin'], [], 'api');

    // Legacy negative transaction defaulted to direction = 'in' plus a valid positive inflow
    Transaction::create([
        'amount' => -9600,
        'user_id' => $ctx['admin']->id,
        'school_id' => $ctx['school']->id,
        'department_id' => $ctx['deptMath']->id,
        'direction' => 'in',
        'type' => 'legacy_adjustment',
        'payment_method' => 'cash',
        'occurred_at' => now(),
    ]);
    Transaction::create([
        'amount' => 2500,
        'user_id' => $ctx['studentUser']->id,
        'school_id' => $ctx['school']->id,
        'department_id' => $ctx['deptMath']->id,
        'direction' => 'in',
        'type' => 'group_checkout',
        'payment_method' => 'cash',
        'occurred_at' => now(),
    ]);

    $overview = $this->withHeaders(['X-School-Id' => $ctx['school']->id])
        ->getJson("/api/principal-desk/overview?date={$ctx['todayStr']}&department_id={$ctx['deptMath']->id}");
    $overview->assertStatus(200);
    expect((float) $overview->json('daily_kpis.cash_in_today'))->toBe(2500.0);

    $studentsRes = $this->withHeaders(['X-School-Id' => $ctx['school']->id])
        ->getJson('/api/students?perPage=50');
    $studentsRes->assertStatus(200);
    $studentRow = collect($studentsRes->json('data'))->firstWhere('id', $ctx['student']->id);
    expect($studentRow)->not->toBeNull();
    expect($studentRow['groups'])->toHaveCount(1);
    expect((float) $studentRow['groups'][0]['pivot']['debt'])->toBe(1500.0);
    expect($studentRow['checkouts'])->toHaveCount(1);

    // Superadmin requesting /api/students with ?school_id=... (without X-School-Id header) still isolates cleanly
    $scopedRes = $this->getJson("/api/students?perPage=50&school_id={$ctx['school']->id}");
    $scopedRes->assertStatus(200);
    $scopedIds = collect($scopedRes->json('data'))->pluck('id')->all();
    expect($scopedIds)->toContain($ctx['student']->id);
    expect($scopedIds)->not->toContain($ctx['otherStudent']->id);
});
