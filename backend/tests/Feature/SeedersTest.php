<?php

use App\Models\Amphi;
use App\Models\Annex;
use App\Models\Checkout;
use App\Models\Contact;
use App\Models\Department;
use App\Models\Exam;
use App\Models\Expense;
use App\Models\FeeInscription;
use App\Models\Group;
use App\Models\LandingPage;
use App\Models\LandingPageTemplate;
use App\Models\Level;
use App\Models\Mark;
use App\Models\MarkSheet;
use App\Models\Notification;
use App\Models\Order;
use App\Models\Permission;
use App\Models\Post;
use App\Models\Presence;
use App\Models\Product;
use App\Models\Receipt;
use App\Models\Room;
use App\Models\School;
use App\Models\SchoolAiAgent;
use App\Models\Section;
use App\Models\Session as ScheduleSession;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\Ticket;
use App\Models\Transaction;
use App\Models\User;
use Database\Seeders\DemoDataSeeder;
use Database\Seeders\ProductionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('ProductionSeeder seeds superadmin with all permissions and core lookups cleanly without demo rows', function () {
    $this->seed(ProductionSeeder::class);
    $this->seed(ProductionSeeder::class);

    $admin = User::query()->where('email', 'admin@admin.com')->firstOrFail();
    expect($admin->role)->toBe('admin');
    expect($admin->birthdate)->toBe('2001-12-11');
    expect($admin->email_verified_at)->not->toBeNull();
    expect(Permission::query()->where('user_id', $admin->id)->count())
        ->toBe(count(ProductionSeeder::ALL_PERMISSIONS));

    expect(Annex::query()->count())->toBe(count(ProductionSeeder::DEFAULT_ANNEXES));
    expect(Room::query()->count())->toBe(count(ProductionSeeder::DEFAULT_ROOMS));
    expect(LandingPageTemplate::query()->where('is_global', true)->count())->toBe(5);
    expect(LandingPageTemplate::query()->whereNotNull('thumbnail')->count())->toBe(0);

    expect(School::query()->count())->toBe(0);
    expect(Student::query()->count())->toBe(0);
    expect(Product::query()->count())->toBe(0);
    expect(Order::query()->count())->toBe(0);
});

test('DemoDataSeeder populates full multi-tenant demo entities idempotently', function () {
    $this->seed(DemoDataSeeder::class);
    $firstUsers = User::query()->count();
    $firstStudents = Student::query()->count();
    $firstGroups = Group::withoutTenantScope()->count();
    $firstOrders = Order::withoutTenantScope()->count();
    $firstTickets = Ticket::withoutTenantScope()->count();

    $this->seed(DemoDataSeeder::class);

    expect(School::query()->count())->toBe(2);
    expect(Department::query()->count())->toBe(8);
    expect(LandingPage::query()->where('status', 'published')->count())->toBe(10);
    expect(SchoolAiAgent::query()->count())->toBe(2);
    expect(User::query()->count())->toBe($firstUsers)->toBe(23);

    $niroAdmin = User::query()->where('email', 'admin.niro@niro.test')->with('schools')->firstOrFail();
    expect($niroAdmin->role)->toBe('employee');
    expect(Permission::query()->where('user_id', $niroAdmin->id)->count())
        ->toBe(count(ProductionSeeder::ALL_PERMISSIONS));
    expect($niroAdmin->schools)->toHaveCount(1);
    expect($niroAdmin->schools->first()->slug)->toBe('niro-complex');
    expect($niroAdmin->schools->first()->pivot->role)->toBe('admin');

    $atlasAdmin = User::query()->where('email', 'admin.atlas@niro.test')->with('schools')->firstOrFail();
    expect($atlasAdmin->role)->toBe('employee');
    expect(Permission::query()->where('user_id', $atlasAdmin->id)->count())
        ->toBe(count(ProductionSeeder::ALL_PERMISSIONS));
    expect($atlasAdmin->schools)->toHaveCount(1);
    expect($atlasAdmin->schools->first()->slug)->toBe('atlas-stem');
    expect($atlasAdmin->schools->first()->pivot->role)->toBe('admin');

    $karim = User::query()->where('email', 'karim.coordinator@niro.test')->firstOrFail();
    expect(Permission::query()->where('user_id', $karim->id)->pluck('name')->all())
        ->toContain('user-management');
    expect(Teacher::query()->count())->toBe(5);
    expect(Student::query()->count())->toBe($firstStudents)->toBe(10);
    expect(Level::withoutTenantScope()->count())->toBe(6);
    expect(Group::withoutTenantScope()->count())->toBe($firstGroups)->toBe(8);
    expect(Presence::query()->count())->toBe(6);
    expect(ScheduleSession::query()->whereNotNull('group_id')->count())->toBe(8);
    expect(Exam::withoutTenantScope()->whereNotNull('teacher_id')->count())->toBe(1);
    expect(MarkSheet::query()->count())->toBe(3);
    expect(Mark::query()->count())->toBe(6);
    expect(Amphi::withoutTenantScope()->count())->toBe(3);
    expect(Section::query()->whereNotNull('amphi_id')->count())->toBe(4);
    expect(Transaction::query()->whereNotNull('user_id')->count())->toBe(4);
    expect(Ticket::withoutTenantScope()->count())->toBe($firstTickets)->toBe(5);
    expect(Product::withoutTenantScope()->count())->toBe(6);
    expect(Order::withoutTenantScope()->count())->toBe($firstOrders)->toBe(4);
    expect(FeeInscription::withoutTenantScope()->count())->toBe(6);
    expect(Checkout::withoutTenantScope()->count())->toBe(6);
    expect(Receipt::withoutTenantScope()->count())->toBe(4);
    expect(Expense::withoutTenantScope()->count())->toBe(4);
    expect(Post::withoutTenantScope()->count())->toBe(4);
    expect(Contact::withoutTenantScope()->count())->toBe(3);
    expect(Notification::query()->count())->toBe(3);
});
