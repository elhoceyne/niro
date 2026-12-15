<?php

use App\Models\Annex;
use App\Models\Checkout;
use App\Models\Exam;
use App\Models\Group;
use App\Models\Level;
use App\Models\School;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\User;
use App\Models\Wallet;
use Database\Seeders\DemoDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

test('online qcm exam lifecycle, duplicate guard, and feature flag enforcement', function () {
    $this->seed(DemoDataSeeder::class);

    $school1 = School::where('slug', 'niro-complex')->firstOrFail();
    $school1Admin = User::where('email', 'admin.niro@niro.test')->firstOrFail();
    $studentUser = User::where('email', 'lina.student@niro.test')->firstOrFail();
    $student = Student::where('user_id', $studentUser->id)->firstOrFail();

    // Ensure online_exams feature is enabled on school1
    $settings = is_array($school1->settings) ? $school1->settings : [];
    $settings['feature_flags'] = array_merge($settings['feature_flags'] ?? [], ['online_exams' => true]);
    $school1->update(['settings' => $settings]);

    Passport::actingAs($school1Admin, [], 'api');
    $headers = ['X-School-Id' => $school1->id];

    // 1. Create Exam
    $createRes = $this->withHeaders($headers)
        ->postJson('/api/exams', [
            'title' => 'BAC Physics Checkpoint Exam',
            'duration' => 45,
            'nb_question' => 2,
            'date' => now()->addDay()->toDateString(),
            'exam_format' => 'qcm',
            'questions' => [
                [
                    'nb_choice' => 3,
                    'content' => 'What is the SI unit of force?',
                    'answer' => 'Newton',
                    'choices' => [
                        ['content' => 'Newton'],
                        ['content' => 'Joule'],
                        ['content' => 'Watt'],
                    ],
                ],
                [
                    'nb_choice' => 2,
                    'content' => 'Speed of light is constant in vacuum?',
                    'answer' => 'True',
                    'choices' => [
                        ['content' => 'True'],
                        ['content' => 'False'],
                    ],
                ],
            ],
        ])
        ->assertOk()
        ->assertJsonStructure(['id', 'exam' => ['id', 'title', 'questions']]);

    $examId = $createRes->json('id');
    expect($examId)->not->toBeEmpty();

    $questionIds = collect($createRes->json('exam.questions'))->pluck('id')->all();
    expect(count($questionIds))->toBe(2);

    // 2. List & Open Exam
    $this->withHeaders($headers)
        ->getJson('/api/exams')
        ->assertOk()
        ->assertJsonFragment(['id' => $examId, 'title' => 'BAC Physics Checkpoint Exam']);

    $this->withHeaders($headers)
        ->putJson("/api/exams/{$examId}/open")
        ->assertOk();

    expect(Exam::findOrFail($examId)->status)->toBe('opened');

    // 3. Student submits answers once -> 200, second submit -> 403
    Passport::actingAs($studentUser, [], 'api');

    $this->withHeaders($headers)
        ->postJson("/api/exams/{$examId}/student-answers", [
            'answers' => [
                ['question_id' => $questionIds[0], 'answer' => 'Newton', 'score' => 10],
                ['question_id' => $questionIds[1], 'answer' => 'True', 'score' => 10],
            ],
        ])
        ->assertOk()
        ->assertJsonFragment(['message' => 'Answers submitted successfully']);

    $this->withHeaders($headers)
        ->postJson("/api/exams/{$examId}/student-answers", [
            'answers' => [
                ['question_id' => $questionIds[0], 'answer' => 'Newton', 'score' => 10],
            ],
        ])
        ->assertStatus(403)
        ->assertJsonFragment(['message' => 'You have already answered this exam.']);

    // 4. Inspect saved student answers & score
    Passport::actingAs($school1Admin, [], 'api');
    $studentExamRes = $this->withHeaders($headers)
        ->getJson("/api/exams/{$examId}/student/{$student->id}")
        ->assertOk();
    expect(collect($studentExamRes->json())->sum('score'))->toEqual(20);

    // 5. Close & delete exam
    $this->withHeaders($headers)
        ->deleteJson("/api/exams/{$examId}/close")
        ->assertOk();
    expect(Exam::findOrFail($examId)->status)->toBe('closed');

    $this->withHeaders($headers)
        ->deleteJson("/api/exams/{$examId}")
        ->assertOk();
    expect(Exam::find($examId))->toBeNull();

    // 6. Feature gate blocks non-super-admin when online_exams is disabled
    $settings['feature_flags']['online_exams'] = false;
    $school1->update(['settings' => $settings]);

    Passport::actingAs($school1Admin, [], 'api');
    $this->withHeaders($headers)
        ->getJson('/api/exams')
        ->assertStatus(403)
        ->assertJsonFragment(['feature' => 'online_exams']);
});

test('cross-school student & parent portals span tenants while staff queries remain strictly isolated', function () {
    $this->seed(DemoDataSeeder::class);

    $school1 = School::where('slug', 'niro-complex')->firstOrFail();
    $school2 = School::where('slug', 'atlas-stem')->firstOrFail();

    $school1Admin = User::where('email', 'admin.niro@niro.test')->firstOrFail();
    $studentUser = User::where('email', 'lina.student@niro.test')->firstOrFail();
    $student = Student::where('user_id', $studentUser->id)->firstOrFail();
    $parentUser = User::where('email', 'mourad.parent@niro.test')->firstOrFail();

    // Attach existing global student user to School 2 without duplicating User or Student row
    $studentUser->schools()->syncWithoutDetaching([
        $school2->id => [
            'role' => 'student',
            'is_default' => false,
        ],
    ]);

    expect(User::where('email', 'lina.student@niro.test')->count())->toBe(1);
    expect(Student::where('user_id', $studentUser->id)->count())->toBe(1);

    // Seed School 2 group + pending checkout for the same global Student
    $level2 = Level::withoutGlobalScope('tenant')->where('school_id', $school2->id)->firstOrFail();
    $teacher2 = Teacher::whereHas('user', fn ($q) => $q->where('school_id', $school2->id))->first();
    if (! $teacher2) {
        $teacher2User = User::where('school_id', $school2->id)->firstOrFail();
        $teacher2 = Teacher::firstOrCreate(
            ['user_id' => $teacher2User->id],
            ['modules' => 'english', 'levels' => 'hs', 'percentage' => 50]
        );
    }

    Annex::firstOrCreate(['annex' => $school2->slug]);
    $groupB = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $school2->id,
        'teacher_id' => $teacher2->id,
        'level_id' => $level2->id,
        'annex' => $school2->slug,
        'name' => 'Atlas Confidential Cross-School Group',
        'module' => 'english',
        'type' => 'monthly',
        'price_per_month' => 2500,
        'percentage' => 50,
        'nb_session' => 4,
        'capacity' => 20,
    ]);

    $groupB->students()->attach($student->id, [
        'nb_session' => 0,
        'debt' => 2500,
        'status' => 'active',
    ]);

    $checkoutB = Checkout::withoutGlobalScope('tenant')->create([
        'student_id' => $student->id,
        'group_id' => $groupB->id,
        'school_id' => $school2->id,
        'month' => (int) now()->format('n'),
        'price' => 2500,
        'discount' => 0,
        'paid_price' => 0,
        'nb_session' => 4,
        'teacher_percentage' => 50,
        'status' => 'pending',
    ]);

    // 1. Staff in School 1 NEVER sees School 2's group or checkout
    Passport::actingAs($school1Admin, [], 'api');
    $this->withHeaders(['X-School-Id' => $school1->id])
        ->getJson('/api/groups/all')
        ->assertOk()
        ->assertJsonMissing(['id' => $groupB->id, 'name' => 'Atlas Confidential Cross-School Group']);

    $this->withHeaders(['X-School-Id' => $school1->id])
        ->getJson('/api/statistics/checkouts')
        ->assertOk()
        ->assertJsonMissing(['id' => $checkoutB->id]);

    // 2. Student /api/me/portal aggregates BOTH School 1 and School 2
    Passport::actingAs($studentUser, [], 'api');
    $mePortal = $this->getJson('/api/me/portal')
        ->assertOk()
        ->json();

    $portalGroupSchoolIds = collect($mePortal['groups'] ?? [])->pluck('school_id')->unique()->all();
    expect($portalGroupSchoolIds)->toContain($school1->id, $school2->id);

    $portalCheckoutIds = collect($mePortal['checkouts'] ?? [])->pluck('id')->all();
    expect($portalCheckoutIds)->toContain($checkoutB->id);

    // 3. Parent /api/parent/portal sees child across both schools + global top-up, allocation, checkout pay
    Passport::actingAs($parentUser, [], 'api');

    $parentPortalBefore = $this->getJson('/api/parent/portal')->assertOk()->json();
    $initialParentBalance = (int) ($parentPortalBefore['parent_wallet']['balance'] ?? 0);

    $childEntry = collect($parentPortalBefore['children'] ?? [])->firstWhere('student_id', $student->id);
    expect($childEntry)->not->toBeNull();
    $childSchoolIds = collect($childEntry['schools'] ?? [])->pluck('school.id')->all();
    expect($childSchoolIds)->toContain($school1->id, $school2->id);

    $school1WalletBefore = (int) (collect($childEntry['schools'])->firstWhere('school.id', $school1->id)['wallet']['balance'] ?? 0);
    $school2WalletBefore = (int) (collect($childEntry['schools'])->firstWhere('school.id', $school2->id)['wallet']['balance'] ?? 0);

    // Global parent wallet deposit (omitting student_id / school_id)
    $topupRes = $this->postJson('/api/parent/wallet/deposit', [
        'amount' => 5000,
        'payment_method' => 'baridimob',
        'notes' => 'Global top-up test',
    ])->assertOk();
    expect((int) $topupRes->json('parent_wallet.balance'))->toBe($initialParentBalance + 5000);

    // Allocate 3000 from global parent wallet to Child's School 2 wallet
    $allocRes = $this->postJson('/api/parent/wallet/allocate', [
        'student_id' => $student->id,
        'school_id' => $school2->id,
        'amount' => 3000,
        'notes' => 'School 2 tuition reserve',
    ])->assertOk();

    expect((int) $allocRes->json('parent_wallet.balance'))->toBe($initialParentBalance + 2000);
    expect((int) $allocRes->json('child_wallet.balance'))->toBe($school2WalletBefore + 3000);

    // School 1 child wallet stays strictly isolated and unchanged
    $school1WalletAfterAlloc = (int) Wallet::where('user_id', $studentUser->id)
        ->where('school_id', $school1->id)
        ->value('balance');
    expect($school1WalletAfterAlloc)->toBe($school1WalletBefore);

    // Pay School 2 pending checkout using child's School 2 wallet
    $this->postJson('/api/parent/checkouts/pay', [
        'student_id' => $student->id,
        'school_id' => $school2->id,
        'checkout_ids' => [$checkoutB->id],
        'payment_method' => 'wallet',
    ])->assertOk()->assertJsonFragment(['message' => 'Child checkouts paid successfully.']);

    expect(Checkout::withoutGlobalScope('tenant')->findOrFail($checkoutB->id)->status)->toBe('paid');
    $school2WalletAfterPay = (int) Wallet::where('user_id', $studentUser->id)
        ->where('school_id', $school2->id)
        ->value('balance');
    expect($school2WalletAfterPay)->toBe($school2WalletBefore + 3000 - 2500);
});
