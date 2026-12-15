<?php

use App\Models\Annex;
use App\Models\ELearnCourse;
use App\Models\ELearnCourseLesson;
use App\Models\ELearnWhiteboard;
use App\Models\Group;
use App\Models\Level;
use App\Models\School;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\Transaction;
use App\Models\User;
use App\Models\Wallet;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

function makeELearnUser(array $overrides = []): User
{
    static $seq = 1;
    $idx = $seq++;
    $user = User::create(array_merge([
        'firstname' => 'User' . $idx,
        'lastname' => 'Member',
        'birthplace' => 'Algiers',
        'birthdate' => '1995-05-05',
        'gender' => 'male',
        'email' => 'elearn_' . $idx . '_' . Str::lower(Str::random(4)) . '@niro.test',
        'password' => \Illuminate\Support\Facades\Hash::make('password123'),
        'role' => 'student',
    ], $overrides));
    $user->email_verified_at = now();
    $user->save();

    return $user;
}

function setupELearnTenantFixture(): array
{
    $owner1 = makeELearnUser(['role' => 'owner', 'firstname' => 'AlphaOwner']);
    $school1 = School::create([
        'owner_id' => $owner1->id,
        'name' => 'Alpha E-Learn Academy',
        'slug' => 'alpha-elearn-' . Str::lower(Str::random(4)),
        'plan' => 'elearn',
        'status' => 'active',
        'settings' => ['elearn_enabled' => true],
    ]);
    $school1->members()->attach($owner1->id, ['role' => 'owner', 'is_default' => true]);
    $owner1->update(['school_id' => $school1->id]);

    $owner2 = makeELearnUser(['role' => 'owner', 'firstname' => 'BetaOwner']);
    $school2 = School::create([
        'owner_id' => $owner2->id,
        'name' => 'Beta E-Learn Academy',
        'slug' => 'beta-elearn-' . Str::lower(Str::random(4)),
        'plan' => 'elearn',
        'status' => 'active',
        'settings' => ['elearn_enabled' => true],
    ]);
    $school2->members()->attach($owner2->id, ['role' => 'owner', 'is_default' => true]);
    $owner2->update(['school_id' => $school2->id]);

    $starterOwner = makeELearnUser(['role' => 'owner', 'firstname' => 'StarterOwner']);
    $starterSchool = School::create([
        'owner_id' => $starterOwner->id,
        'name' => 'Starter Only School',
        'slug' => 'starter-only-' . Str::lower(Str::random(4)),
        'plan' => 'starter',
        'status' => 'active',
        'settings' => ['elearn_enabled' => false],
    ]);
    $starterSchool->members()->attach($starterOwner->id, ['role' => 'owner', 'is_default' => true]);
    $starterOwner->update(['school_id' => $starterSchool->id]);

    // Teacher in School 1
    $teacherUser1 = makeELearnUser([
        'role' => 'teacher',
        'school_id' => $school1->id,
        'firstname' => 'Karim',
        'lastname' => 'Teach',
    ]);
    $school1->members()->attach($teacherUser1->id, ['role' => 'member', 'is_default' => true]);
    $teacher1 = Teacher::forceCreate(['user_id' => $teacherUser1->id, 'modules' => 'Math', 'levels' => 'HS', 'percentage' => 50]);

    $teacherUser2 = makeELearnUser([
        'role' => 'teacher',
        'school_id' => $school1->id,
        'firstname' => 'Lina',
        'lastname' => 'Physics',
    ]);
    $school1->members()->attach($teacherUser2->id, ['role' => 'member', 'is_default' => true]);
    $teacher2 = Teacher::forceCreate(['user_id' => $teacherUser2->id, 'modules' => 'Physics', 'levels' => 'HS', 'percentage' => 40]);

    $level1 = Level::withoutGlobalScope('tenant')->create([
        'school_id' => $school1->id,
        'education' => 'High School',
        'year' => '3AS',
        'specialty' => 'STEM',
    ]);

    Annex::firstOrCreate(['annex' => 'school']);
    $groupA = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $school1->id,
        'annex' => 'school',
        'name' => 'Cohort Math A',
        'type' => 'normal',
        'module' => 'Math',
        'capacity' => 25,
        'percentage' => 50,
        'price_per_month' => 3000,
        'nb_session' => 4,
        'teacher_id' => $teacher1->id,
        'level_id' => $level1->id,
    ]);

    // Enrolled Student 1 + Unenrolled Student 2 in School 1
    $studentUser1 = makeELearnUser([
        'role' => 'student',
        'school_id' => $school1->id,
        'firstname' => 'Yacine',
        'lastname' => 'Student1',
    ]);
    $school1->members()->attach($studentUser1->id, ['role' => 'member', 'is_default' => true]);
    $student1 = Student::forceCreate([
        'user_id' => $studentUser1->id,
        'level_id' => $level1->id,
    ]);
    Wallet::create([
        'user_id' => $studentUser1->id,
        'school_id' => $school1->id,
        'balance' => 10000,
        'auto_checkout' => true,
    ]);
    DB::table('group_student')->insert([
        'group_id' => $groupA->id,
        'student_id' => $student1->id,
        'first_month' => 1,
        'first_session' => 1,
        'last_month' => 1,
        'last_session' => 4,
        'nb_paid_session' => 4,
        'nb_unpaid_session' => 0,
        'nb_session' => 4,
        'status' => 'active',
        'debt' => 0,
        'discount' => 0,
    ]);

    $studentUser2 = makeELearnUser([
        'role' => 'student',
        'school_id' => $school1->id,
        'firstname' => 'Amel',
        'lastname' => 'Student2',
    ]);
    $school1->members()->attach($studentUser2->id, ['role' => 'member', 'is_default' => true]);
    $student2 = Student::forceCreate([
        'user_id' => $studentUser2->id,
        'level_id' => $level1->id,
    ]);

    return compact(
        'owner1', 'school1',
        'owner2', 'school2',
        'starterOwner', 'starterSchool',
        'teacherUser1', 'teacher1', 'teacherUser2', 'teacher2',
        'level1', 'groupA',
        'studentUser1', 'student1', 'studentUser2', 'student2'
    );
}

test('elearn plan gate blocks starter schools and unlocks when activated', function () {
    $fx = setupELearnTenantFixture();

    Passport::actingAs($fx['starterOwner']);
    $this->withHeaders(['X-School-Id' => $fx['starterSchool']->id])
        ->getJson('/api/elearn/overview')
        ->assertStatus(403)
        ->assertJsonPath('code', 'ELEARN_PLAN_REQUIRED');

    // Activate E-Learn on that school via API update
    Passport::actingAs($fx['starterOwner']);
    $this->putJson("/api/schools/{$fx['starterSchool']->id}", [
        'plan' => 'elearn',
        'elearn_enabled' => true,
    ])->assertOk()->assertJsonPath('elearn_enabled', true);

    Passport::actingAs($fx['starterOwner']);
    $this->withHeaders(['X-School-Id' => $fx['starterSchool']->id])
        ->getJson('/api/elearn/overview')
        ->assertOk()
        ->assertJsonPath('school.elearn_enabled', true);
});

test('whiteboard supports open, private invited, group access modes, live sync & cursor cache, plus school isolation', function () {
    $fx = setupELearnTenantFixture();
    $headers = ['X-School-Id' => $fx['school1']->id];

    // Create private invited whiteboard inviting only student1
    Passport::actingAs($fx['teacherUser1']);
    $wbRes = $this->withHeaders($headers)->postJson('/api/elearn/whiteboards', [
        'title' => 'Private Calculus Review',
        'access_mode' => 'private_invited',
        'delivery_mode' => 'online',
        'invited_user_ids' => [$fx['studentUser1']->id],
        'max_participants' => 10,
    ])->assertCreated();

    $wbId = $wbRes->json('whiteboard.id');
    $wbCode = $wbRes->json('whiteboard.join_code');
    expect($wbCode)->not->toBeEmpty();

    // Uninvited student2 is blocked
    Passport::actingAs($fx['studentUser2']);
    $this->withHeaders($headers)->getJson("/api/elearn/whiteboards/{$wbId}")->assertStatus(403);

    // Cross-tenant school user (even with E-Learn enabled on school2) is isolated
    Passport::actingAs($fx['owner2']);
    $this->withHeaders(['X-School-Id' => $fx['school2']->id])
        ->getJson("/api/elearn/whiteboards/{$wbId}")
        ->assertNotFound();

    // Invited student1 joins & syncs an element + updates cursor
    Passport::actingAs($fx['studentUser1']);
    $this->withHeaders($headers)->postJson("/api/elearn/whiteboards/join/{$wbCode}")->assertOk();

    $elemId = (string) Str::uuid();
    $this->withHeaders($headers)->postJson("/api/elearn/whiteboards/{$wbId}/elements/sync", [
        'upserts' => [[
            'id' => $elemId,
            'type' => 'rect',
            'x' => 100,
            'y' => 150,
            'width' => 180,
            'height' => 90,
            'props_json' => ['stroke' => '#2563eb', 'fill' => '#dbeafe'],
        ]],
    ])->assertOk()->assertJsonPath('version', 2);

    $this->withHeaders($headers)->postJson("/api/elearn/whiteboards/{$wbId}/cursor", [
        'x' => 240,
        'y' => 320,
        'tool' => 'pen',
    ])->assertOk()->assertJsonCount(1, 'cursors');

    // Delta poll for teacher shows version 2 element
    Passport::actingAs($fx['teacherUser1']);
    $this->withHeaders($headers)->getJson("/api/elearn/whiteboards/{$wbId}/sync?since_version=1")
        ->assertOk()
        ->assertJsonPath('version', 2)
        ->assertJsonCount(1, 'changes');

    // Group-scoped whiteboard blocks unenrolled student2 and admits enrolled student1
    $grpBoard = $this->withHeaders($headers)->postJson('/api/elearn/whiteboards', [
        'title' => 'Cohort Math A Board',
        'access_mode' => 'group',
        'delivery_mode' => 'in_class',
        'group_ids' => [$fx['groupA']->id],
    ])->assertCreated();
    $grpBoardId = $grpBoard->json('whiteboard.id');

    Passport::actingAs($fx['studentUser2']);
    $this->withHeaders($headers)->getJson("/api/elearn/whiteboards/{$grpBoardId}")->assertStatus(403);

    Passport::actingAs($fx['studentUser1']);
    $this->withHeaders($headers)->getJson("/api/elearn/whiteboards/{$grpBoardId}")->assertOk();
});

test('meeting supports WebRTC signal exchange, capacity guard, and host lock/mute moderation', function () {
    $fx = setupELearnTenantFixture();
    $headers = ['X-School-Id' => $fx['school1']->id];

    Passport::actingAs($fx['teacherUser1']);
    $meetRes = $this->withHeaders($headers)->postJson('/api/elearn/meetings', [
        'title' => 'Live Physics Lab',
        'access_mode' => 'independent_open',
        'delivery_mode' => 'online',
        'room_mode' => 'interactive',
        'max_participants' => 2,
        'auto_create_whiteboard' => true,
    ])->assertCreated();

    $meetingId = $meetRes->json('meeting.id');
    expect($meetRes->json('meeting.whiteboard_id'))->not->toBeNull();

    // Host and Student1 join (2 active participants)
    $this->withHeaders($headers)->postJson("/api/elearn/meetings/{$meetingId}/join")->assertOk();
    Passport::actingAs($fx['studentUser1']);
    $this->withHeaders($headers)->postJson("/api/elearn/meetings/{$meetingId}/join")->assertOk();

    // 3rd non-host user hits capacity limit of 2
    Passport::actingAs($fx['studentUser2']);
    $this->withHeaders($headers)->postJson("/api/elearn/meetings/{$meetingId}/join")->assertStatus(422);

    // WebRTC offer/answer exchange over signal relay
    Passport::actingAs($fx['studentUser1']);
    $this->withHeaders($headers)->postJson("/api/elearn/meetings/{$meetingId}/signals", [
        'to_user_id' => $fx['teacherUser1']->id,
        'type' => 'offer',
        'payload' => ['sdp' => 'v=0-fake-offer'],
    ])->assertCreated();

    Passport::actingAs($fx['teacherUser1']);
    $poll = $this->withHeaders($headers)->getJson("/api/elearn/meetings/{$meetingId}/signals?after_id=0")
        ->assertOk();
    $types = collect($poll->json('signals'))->pluck('type')->all();
    expect($types)->toContain('offer');

    // Host mutes all & locks meeting
    $this->withHeaders($headers)->postJson("/api/elearn/meetings/{$meetingId}/host-action", [
        'action' => 'mute_all',
    ])->assertOk();
    $this->withHeaders($headers)->postJson("/api/elearn/meetings/{$meetingId}/host-action", [
        'action' => 'toggle_lock',
    ])->assertOk()->assertJsonPath('meeting.is_locked', true);
});

test('courses support multi-teacher cuts, pptx extraction, 206 video streaming, wallet enrollment, resume progress & payouts', function () {
    Storage::fake('local');
    Storage::fake('public');
    $fx = setupELearnTenantFixture();
    $headers = ['X-School-Id' => $fx['school1']->id];

    // 1. Create published course with 2 teachers (1 percentage cut, 1 fixed cut) + discount pricing
    Passport::actingAs($fx['owner1']);
    $courseRes = $this->withHeaders($headers)->postJson('/api/elearn/courses', [
        'title' => 'Complete Algorithms Bootcamp',
        'target_audience' => 'Students targeting BAC & Coding Olympiads',
        'description' => 'Master graphs, DP, and complexity step by step.',
        'price' => 5000,
        'discount_price' => 4000,
        'status' => 'published',
        'level_ids' => [$fx['level1']->id],
        'teachers' => [
            ['teacher_id' => $fx['teacher1']->id, 'cut_type' => 'percentage', 'cut_value' => 40, 'is_primary' => true],
            ['teacher_id' => $fx['teacher2']->id, 'cut_type' => 'fixed', 'cut_value' => 500, 'is_primary' => false],
        ],
    ])->assertCreated();

    $courseId = $courseRes->json('course.id');
    expect((float) $courseRes->json('course.effective_price'))->toBe(4000.0);

    // 2. Add section + synthetic .pptx slides lesson + MP4 video lesson
    $secRes = $this->withHeaders($headers)->postJson("/api/elearn/courses/{$courseId}/sections", [
        'title' => 'Week 1: Foundations',
    ])->assertCreated();
    $secId = $secRes->json('section.id');

    $tmpPptx = tempnam(sys_get_temp_dir(), 'pptx_') . '.pptx';
    $zip = new ZipArchive();
    $zip->open($tmpPptx, ZipArchive::CREATE | ZipArchive::OVERWRITE);
    $zip->addFromString(
        'ppt/slides/slide1.xml',
        '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Graph Theory Basics</a:t></a:r></a:p><a:p><a:r><a:t>Nodes and edges model networks.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>'
    );
    $zip->close();

    $pptxUpload = new UploadedFile($tmpPptx, 'lecture1.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', null, true);
    $slidesRes = $this->withHeaders($headers)->post("/api/elearn/courses/{$courseId}/lessons", [
        'section_id' => $secId,
        'title' => 'Graph Theory Deck',
        'content_type' => 'slides',
        'media_file' => $pptxUpload,
    ])->assertCreated();
    @unlink($tmpPptx);

    $slidesLessonId = $slidesRes->json('lesson.id');
    expect($slidesRes->json('lesson.slides_json.0.title'))->toBe('Graph Theory Basics');

    $videoContent = str_repeat('0123456789ABCDEF', 32); // 512 bytes
    $videoUpload = UploadedFile::fake()->createWithContent('intro.mp4', $videoContent);
    $videoRes = $this->withHeaders($headers)->post("/api/elearn/courses/{$courseId}/lessons", [
        'section_id' => $secId,
        'title' => 'Video Walkthrough',
        'content_type' => 'video',
        'duration_seconds' => 200,
        'media_file' => $videoUpload,
    ])->assertCreated();
    $videoLessonId = $videoRes->json('lesson.id');

    // 3. Student enrolls via wallet -> deducts 4000 DZD from 10000 -> leaves 6000, records ledger tx
    Passport::actingAs($fx['studentUser1']);
    $this->withHeaders($headers)->postJson("/api/elearn/courses/{$courseId}/enroll", [
        'payment_method' => 'wallet',
    ])->assertCreated()->assertJsonPath('enrollment.paid_price', 4000);

    $wallet = Wallet::query()->where('user_id', $fx['studentUser1']->id)->where('school_id', $fx['school1']->id)->firstOrFail();
    expect((int) $wallet->balance)->toBe(6000);
    expect(Transaction::query()->where('type', 'course_enrollment')->where('school_id', $fx['school1']->id)->count())->toBe(1);

    // 4. HTTP 206 Partial Content byte-range video streaming
    $streamResp = $this->withHeaders(array_merge($headers, ['Range' => 'bytes=0-15']))
        ->get("/api/elearn/lessons/{$videoLessonId}/stream");
    $streamResp->assertStatus(206);
    expect($streamResp->headers->get('Content-Range'))->toBe('bytes 0-15/512');
    expect($streamResp->streamedContent())->toBe('0123456789ABCDEF');

    // 5. Progress tracking & exact resume-where-stopped
    $this->withHeaders($headers)->postJson("/api/elearn/lessons/{$videoLessonId}/progress", [
        'last_position_seconds' => 84,
        'duration_seconds' => 200,
    ])->assertOk()
      ->assertJsonPath('lesson_progress.last_position_seconds', 84)
      ->assertJsonPath('last_lesson_id', $videoLessonId);

    $this->withHeaders($headers)->postJson("/api/elearn/lessons/{$slidesLessonId}/progress", [
        'current_slide' => 0,
        'total_slides' => 1,
        'mark_completed' => true,
    ])->assertOk();

    $overview = $this->withHeaders($headers)->getJson('/api/elearn/overview')->assertOk();
    expect($overview->json('continue_learning.0.last_lesson_id'))->toBe($slidesLessonId);

    // 6. Payout preview + settle + 409 anti-double-pay protection for Course Teachers
    Passport::actingAs($fx['owner1']);
    $preview = $this->withHeaders($headers)->getJson('/api/payouts/preview?category=elearn_course_teacher')
        ->assertOk();
    $rows = collect($preview->json('data'));
    $t1Row = $rows->firstWhere('recipient_teacher_id', $fx['teacher1']->id);
    $t2Row = $rows->firstWhere('recipient_teacher_id', $fx['teacher2']->id);
    expect((float) $t1Row['unpaid_balance'])->toBe(1600.0); // 40% of 4000
    expect((float) $t2Row['unpaid_balance'])->toBe(500.0);  // fixed 500

    $settlePayload = [
        'category' => 'elearn_course_teacher',
        'recipient_key' => $t1Row['recipient_key'],
        'recipient_type' => 'teacher',
        'recipient_teacher_id' => $t1Row['recipient_teacher_id'],
        'recipient_name' => $t1Row['recipient_name'],
        'payment_method' => 'cash',
        'items' => $t1Row['unpaid_items'],
    ];

    $this->withHeaders($headers)->postJson('/api/payouts/settle', $settlePayload)
        ->assertCreated()
        ->assertJsonPath('payout.payout_amount', 1600);

    // Re-settling exact same items must return 409 Conflict
    $this->withHeaders($headers)->postJson('/api/payouts/settle', $settlePayload)
        ->assertStatus(409);
});
