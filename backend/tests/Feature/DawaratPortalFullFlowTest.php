<?php

use App\Models\Amphi;
use App\Models\Annex;
use App\Models\Group;
use App\Models\Level;
use App\Models\Payout;
use App\Models\PayoutItem;
use App\Models\Presence;
use App\Models\School;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\Ticket;
use App\Models\Transaction;
use App\Models\User;
use Database\Seeders\DemoDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

test('multi-level rotated amphitheater, dawarat setup, multi-teacher session splits, seat conflicts, attendance, payouts and 422 FK delete guards', function () {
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
    $annex = Annex::firstOrCreate(['annex' => $school1->slug], ['annex' => $school1->slug]);

    // Create two isolated teachers so payout math is 100% deterministic
    $t1Res = $this->withHeaders($headers)
        ->postJson('/api/users', [
            'role' => 'teacher',
            'firstname' => 'Walid',
            'lastname' => 'DawaratOne',
            'email' => 'walid.dawarat.' . Str::lower(Str::random(5)) . '@niro.test',
            'birthdate' => '1988-05-10',
            'birthplace' => 'Algiers',
            'address' => 'Hydra',
            'gender' => 'male',
            'phone_numbers' => ['0555123401'],
            'percentage' => 50,
            'modules' => ['physics'],
            'levels' => [$level->education],
        ])
        ->assertCreated();
    $teacher1 = Teacher::where('user_id', $t1Res->json('id'))->firstOrFail();

    $t2Res = $this->withHeaders($headers)
        ->postJson('/api/users', [
            'role' => 'teacher',
            'firstname' => 'Meriem',
            'lastname' => 'DawaratTwo',
            'email' => 'meriem.dawarat.' . Str::lower(Str::random(5)) . '@niro.test',
            'birthdate' => '1991-08-20',
            'birthplace' => 'Algiers',
            'address' => 'Kouba',
            'gender' => 'female',
            'phone_numbers' => ['0555123402'],
            'percentage' => 30,
            'modules' => ['mathematics'],
            'levels' => [$level->education],
        ])
        ->assertCreated();
    $teacher2 = Teacher::where('user_id', $t2Res->json('id'))->firstOrFail();

    // 1. Create Multi-Level Rotated Amphitheater (Ground 2x3 + 2x3 = 12, Balcony 1x4 = 4 => 16 seats)
    $amphiRes = $this->withHeaders($headers)
        ->postJson('/api/amphitheaters', [
            'name' => 'Grand Rotated Hall Spec',
            'location' => 'Building B',
            'venue_type' => 'multi_level_theater',
            'layout_json' => [
                'version' => 1,
                'venueType' => 'multi_level_theater',
                'levels' => [
                    [
                        'id' => 'ground',
                        'name' => 'Main Bowl',
                        'elevation' => 0,
                        'stage' => ['x' => 260, 'y' => 30, 'width' => 300, 'height' => 55, 'shape' => 'curved', 'label' => 'Stage'],
                        'blocks' => [
                            ['id' => 'g-left', 'name' => 'Left Wing', 'code' => 'L', 'tier' => 'standard', 'x' => 80, 'y' => 160, 'rows' => 2, 'cols' => 3, 'rotation' => -18, 'curve' => 8, 'disabledSeats' => []],
                            ['id' => 'g-right', 'name' => 'Right Wing', 'code' => 'R', 'tier' => 'vip', 'x' => 480, 'y' => 160, 'rows' => 2, 'cols' => 3, 'rotation' => 18, 'curve' => 8, 'disabledSeats' => []],
                        ],
                    ],
                    [
                        'id' => 'balcony',
                        'name' => 'Balcony Tier',
                        'elevation' => 1,
                        'blocks' => [
                            ['id' => 'b-center', 'name' => 'Balcony', 'code' => 'B', 'tier' => 'balcony', 'x' => 260, 'y' => 180, 'rows' => 1, 'cols' => 4, 'rotation' => 0, 'curve' => 14, 'disabledSeats' => []],
                        ],
                    ],
                ],
            ],
        ])
        ->assertStatus(201);
    $amphiId = $amphiRes->json('data.id');
    expect((int) $amphiRes->json('data.capacity'))->toBe(16);

    // 2. Create one-time Dawarat bound to that amphitheater (4000 DZD per ticket, 2 fixed sessions)
    $dawaratRes = $this->withHeaders($headers)
        ->postJson('/api/dawarat', [
            'teacher_id' => $teacher1->id,
            'level_id' => $level->id,
            'amphi_id' => $amphiId,
            'annex' => $annex->annex,
            'name' => 'BAC Physics Bootcamp Spec',
            'module' => 'physics',
            'capacity' => 16,
            'nb_session' => 2,
            'price_per_month' => 4000,
            'teacher_cut_type' => 'percentage',
            'percentage' => 50,
        ])
        ->assertOk();
    $dawaratId = $dawaratRes->json('id');

    // Assigned amphitheater cannot be deleted while Dawarat references it (422 guard)
    $this->withHeaders($headers)
        ->deleteJson("/api/amphitheaters/{$amphiId}")
        ->assertStatus(422);

    // 3. Create Dawarat session & sync two teachers (Teacher 1 fixed 1500, Teacher 2 percentage 25%)
    $sessionRes = $this->withHeaders($headers)
        ->postJson("/api/dawarat/{$dawaratId}/sessions", [
            'starts_at' => '2026-12-20 10:00:00',
            'ends_at' => '2026-12-20 12:00:00',
            'repeating' => 'weekly',
            'session_teachers' => [
                ['teacher_id' => $teacher1->id, 'cut_type' => 'fixed', 'cut_value' => 1500],
                ['teacher_id' => $teacher2->id, 'cut_type' => 'percentage', 'cut_value' => 25],
            ],
        ])
        ->assertOk();
    $sessionId = $sessionRes->json('session.id') ?? $sessionRes->json('id');
    if ($sessionId) {
        $this->withHeaders($headers)
            ->putJson("/api/dawarat/sessions/{$sessionId}/teachers", [
                'teachers' => [
                    ['teacher_id' => $teacher1->id, 'cut_type' => 'fixed', 'cut_value' => 1500],
                    ['teacher_id' => $teacher2->id, 'cut_type' => 'percentage', 'cut_value' => 25],
                ],
            ])
            ->assertOk();
    }

    // Ensure 2 students exist
    $students = Student::whereHas('user', fn ($q) => $q->where('school_id', $school1->id))
        ->take(2)
        ->get()
        ->values();
    expect($students->count())->toBe(2);

    // 4. Book specific seat ground:g-left:0:0 (waiting), verify duplicate seat booking is blocked, waiting list, cancel + delete
    $ticket1Res = $this->withHeaders($headers)
        ->postJson('/api/tickets', [
            'student_id' => $students[0]->id,
            'dawarat_id' => $dawaratId,
            'row' => 0,
            'seat' => 0,
            'seat_key' => 'ground:g-left:0:0',
            'seat_label' => 'L1-1',
            'level_name' => 'Main Bowl',
            'section_name' => 'Left Wing',
            'discount' => 0,
        ])
        ->assertStatus(201);
    $ticket1Id = $ticket1Res->json('data.id');

    $waitingIds = collect($this->withHeaders($headers)
        ->getJson('/api/tickets/waiting')
        ->assertOk()
        ->json('data'))
        ->pluck('id')
        ->all();
    expect($waitingIds)->toContain($ticket1Id);

    // Booking same seat_key fails (409 or 422)
    $dupSeatRes = $this->withHeaders($headers)
        ->postJson('/api/tickets', [
            'student_id' => $students[1]->id,
            'dawarat_id' => $dawaratId,
            'row' => 0,
            'seat' => 0,
            'seat_key' => 'ground:g-left:0:0',
            'seat_label' => 'L1-1',
        ]);
    expect([409, 422])->toContain($dupSeatRes->status());

    // Workshop with tickets cannot be deleted (422 guard)
    $this->withHeaders($headers)
        ->deleteJson("/api/dawarat/{$dawaratId}")
        ->assertStatus(422);

    // Book different seat -> cancel -> delete
    $ticket2Res = $this->withHeaders($headers)
        ->postJson('/api/tickets', [
            'student_id' => $students[1]->id,
            'dawarat_id' => $dawaratId,
            'row' => 0,
            'seat' => 1,
            'seat_key' => 'ground:g-right:0:1',
            'seat_label' => 'R1-2',
        ])
        ->assertStatus(201);
    $ticket2Id = $ticket2Res->json('data.id');

    $this->withHeaders($headers)
        ->deleteJson("/api/tickets/{$ticket2Id}/cancel")
        ->assertOk();
    $this->withHeaders($headers)
        ->deleteJson("/api/tickets/{$ticket2Id}")
        ->assertNoContent();
    expect(Ticket::find($ticket2Id))->toBeNull();

    // 5. Pay ticket 1 -> 200, writes dawarat_ticket ('in') ledger row
    $this->withHeaders($headers)
        ->postJson("/api/tickets/{$ticket1Id}/pay", [
            'payment_method' => 'ccp',
            'user' => ['id' => $school1Admin->id],
        ])
        ->assertOk();
    expect(Ticket::findOrFail($ticket1Id)->status)->toBe('paid');

    $ticketTx = Transaction::withoutGlobalScope('tenant')
        ->where('school_id', $school1->id)
        ->where('reference_type', 'ticket')
        ->where('reference_id', $ticket1Id)
        ->where('type', 'dawarat_ticket')
        ->firstOrFail();
    expect($ticketTx->direction)->toBe('in')
        ->and((float) $ticketTx->amount)->toBe(4000.0);

    // 6. Dawarat attendance sheet & mark student present
    $groupModel = Group::withoutGlobalScope('tenant')->with('sessions')->findOrFail($dawaratId);
    $attachedSessionId = $groupModel->sessions->firstOrFail()->id;
    $presenceRes = $this->withHeaders($headers)
        ->postJson('/api/dawarat/attendance/presence', [
            'group_id' => $dawaratId,
            'session_id' => $attachedSessionId,
            'starts_at' => '2026-12-20 10:00:00',
            'ends_at' => '2026-12-20 12:00:00',
        ])
        ->assertOk();
    $presenceId = $presenceRes->json('id');

    $this->withHeaders($headers)
        ->postJson('/api/dawarat/attendance/mark/presence', [
            'presence' => $presenceId,
            'student' => $students[0]->id,
        ])
        ->assertOk();
    expect(Presence::findOrFail($presenceId)->students()->where('student_id', $students[0]->id)->firstOrFail()->pivot->status)
        ->toBe('present');

    // 7. Dawarat Teacher Payouts: preview both teachers (1500 fixed, 25% of 4000 = 1000), settle, 409 double-pay, CSV export & void
    $previewRows = collect($this->withHeaders($headers)
        ->getJson("/api/payouts/preview?category=dawarat_teacher&dawarat_id={$dawaratId}")
        ->assertOk()
        ->json('data'));

    $t1Preview = $previewRows->firstWhere('recipient_teacher_id', $teacher1->id);
    $t2Preview = $previewRows->firstWhere('recipient_teacher_id', $teacher2->id);
    expect($t1Preview)->not->toBeNull()
        ->and((float) $t1Preview['unpaid_balance'])->toBe(1500.0)
        ->and($t2Preview)->not->toBeNull()
        ->and((float) $t2Preview['unpaid_balance'])->toBe(1000.0);

    $settlePayload = [
        'category' => 'dawarat_teacher',
        'recipient_key' => $t1Preview['recipient_key'],
        'recipient_type' => 'teacher',
        'recipient_teacher_id' => $teacher1->id,
        'recipient_name' => $t1Preview['recipient_name'],
        'payment_method' => 'bank_transfer',
        'items' => $t1Preview['unpaid_items'],
    ];

    $settleRes = $this->withHeaders($headers)
        ->postJson('/api/payouts/settle', $settlePayload)
        ->assertCreated();
    $payoutId = $settleRes->json('payout.id');
    $refCode = $settleRes->json('payout.reference_code');
    expect((float) $settleRes->json('payout.payout_amount'))->toBe(1500.0);

    // Double-pay guard -> 409
    $this->withHeaders($headers)
        ->postJson('/api/payouts/settle', $settlePayload)
        ->assertStatus(409);

    // Export CSV -> UTF-8 BOM + ref code
    $csvRes = $this->withHeaders($headers)
        ->get("/api/payouts/export?category=dawarat_teacher&dawarat_id={$dawaratId}")
        ->assertOk();
    expect(strtolower((string) $csvRes->headers->get('content-type')))->toContain('text/csv');
    $csvBody = $csvRes->streamedContent();
    expect(str_starts_with($csvBody, "\xEF\xBB\xBF"))->toBeTrue()
        ->and($csvBody)->toContain($refCode);

    // Void payout -> 200, writes payout_reversal, releases item
    $this->withHeaders($headers)
        ->postJson("/api/payouts/{$payoutId}/void")
        ->assertOk()
        ->assertJsonPath('payout.status', 'voided');

    expect(Payout::findOrFail($payoutId)->status)->toBe('voided')
        ->and(PayoutItem::where('payout_id', $payoutId)->count())->toBe(0);

    $revTx = Transaction::withoutGlobalScope('tenant')
        ->where('reference_type', 'payout')
        ->where('reference_id', $payoutId)
        ->where('type', 'payout_reversal')
        ->firstOrFail();
    expect($revTx->direction)->toBe('in')
        ->and((float) $revTx->amount)->toBe(1500.0);
});
