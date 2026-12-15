<?php

use App\Models\Amphi;
use App\Models\Annex;
use App\Models\Group;
use App\Models\Level;
use App\Models\School;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

test('multi-level rotated amphitheater and 2d classroom calculate capacity and support public atomic seat booking', function () {
    Mail::fake();

    $admin = User::create([
        'role' => 'admin',
        'firstname' => 'Venue',
        'lastname' => 'Admin',
        'email' => 'venue-admin@niro.test',
        'password' => Hash::make('secret123'),
        'gender' => 'male',
        'address' => 'Algiers',
        'birthdate' => '1988-01-01',
        'birthplace' => 'Algiers',
    ]);

    $school = School::create([
        'owner_id' => $admin->id,
        'name' => 'Venue Test Academy',
        'slug' => 'venue-test-academy',
        'plan' => 'enterprise',
        'status' => 'active',
        'max_departments' => 5,
    ]);

    $level = Level::withoutGlobalScope('tenant')->create([
        'school_id' => $school->id,
        'education' => 'High School',
        'year' => 3,
        'specialty' => 'Sciences',
    ]);

    Passport::actingAs($admin, [], 'api');

    // 1. Create complex Multi-Level Rotated Amphitheater (Ground 2x4 + 3x4 with 2 disabled = 18 seats; Balcony 2x3 = 6 seats => 24 total)
    $multiRes = $this->withHeaders(['X-School-Id' => $school->id])
        ->postJson('/api/amphitheaters', [
            'name' => 'Grand Theater Alpha',
            'location' => 'Main Complex',
            'venue_type' => 'multi_level_theater',
            'layout_json' => [
                'version' => 1,
                'venueType' => 'multi_level_theater',
                'levels' => [
                    [
                        'id' => 'ground',
                        'name' => 'Ground Floor',
                        'elevation' => 0,
                        'stage' => ['x' => 280, 'y' => 40, 'width' => 320, 'height' => 60, 'shape' => 'curved', 'label' => 'Main Stage'],
                        'blocks' => [
                            ['id' => 'left', 'name' => 'Left Wing', 'code' => 'L', 'tier' => 'standard', 'x' => 100, 'y' => 180, 'rows' => 2, 'cols' => 4, 'rotation' => -20, 'curve' => 10, 'disabledSeats' => []],
                            ['id' => 'right', 'name' => 'Right Wing', 'code' => 'R', 'tier' => 'vip', 'x' => 520, 'y' => 180, 'rows' => 3, 'cols' => 4, 'rotation' => 20, 'curve' => 12, 'disabledSeats' => ['0:0', '0:1']],
                        ],
                    ],
                    [
                        'id' => 'balcony',
                        'name' => 'Mezzanine Balcony',
                        'elevation' => 1,
                        'blocks' => [
                            ['id' => 'bal-c', 'name' => 'Balcony Center', 'code' => 'B', 'tier' => 'balcony', 'x' => 300, 'y' => 200, 'rows' => 2, 'cols' => 3, 'rotation' => 0, 'curve' => 18, 'disabledSeats' => []],
                        ],
                    ],
                ],
            ],
        ]);
    $multiRes->assertStatus(201);
    expect((int) $multiRes->json('data.capacity'))->toBe(24);
    expect($multiRes->json('data.venue_type'))->toBe('multi_level_theater');
    $amphiId = $multiRes->json('data.id');

    // 2. Also create a simple 2D Classroom venue (4 x 5 = 20 seats)
    $clsRes = $this->withHeaders(['X-School-Id' => $school->id])
        ->postJson('/api/amphitheaters', [
            'name' => 'Classroom 101',
            'location' => '2nd Floor',
            'venue_type' => 'classroom_2d',
            'nb_rows' => 4,
            'nb_columns' => 5,
            'layout_json' => [
                'version' => 1,
                'venueType' => 'classroom_2d',
                'levels' => [
                    [
                        'id' => 'room',
                        'name' => 'Classroom 2D',
                        'blocks' => [
                            ['id' => 'main', 'name' => 'Desks', 'code' => 'D', 'rows' => 4, 'cols' => 5, 'rotation' => 0, 'curve' => 0, 'disabledSeats' => []],
                        ],
                    ],
                ],
            ],
        ]);
    $clsRes->assertStatus(201);
    expect((int) $clsRes->json('data.capacity'))->toBe(20);
    expect($clsRes->json('data.venue_type'))->toBe('classroom_2d');

    // 3. Create Dawarat event bound to Grand Theater Alpha
    $annex = Annex::firstOrCreate(['annex' => 'Main'], ['annex' => 'Main']);
    $dawarat = Group::withoutGlobalScope('tenant')->create([
        'school_id' => $school->id,
        'level_id' => $level->id,
        'amphi_id' => $amphiId,
        'annex' => $annex->annex,
        'name' => 'Physics Intensive Bootcamp',
        'module' => 'Physics',
        'type' => 'dawarat',
        'capacity' => 24,
        'price_per_month' => 3000,
        'percentage' => 50,
        'nb_session' => 2,
    ]);

    // 4. Public GET /api/dawarat/{id}/seating loads layout_json without auth
    auth()->forgetGuards();
    $seatingRes = $this->getJson("/api/dawarat/{$dawarat->id}/seating");
    $seatingRes->assertStatus(200);
    expect($seatingRes->json('data.amphi.venue_type'))->toBe('multi_level_theater');
    expect($seatingRes->json('data.amphi.layout_json.levels'))->toHaveCount(2);
    expect($seatingRes->json('data.booked_seats'))->toBe([]);

    // 5. Public guest books a specific rotated/level seat
    $bookRes = $this->postJson('/api/guest-ticket', [
        'firstname' => 'Amira',
        'lastname' => 'Khelifa',
        'phone_numbers' => ['+213551112233'],
        'gender' => 'female',
        'email' => 'amira.seat@niro.test',
        'level_id' => $level->id,
        'dawarat_id' => $dawarat->id,
        'row' => 0,
        'seat' => 2,
        'seat_key' => 'ground:right:0:2',
        'seat_label' => 'Ground Floor · Right Wing · R-A3',
        'level_name' => 'Ground Floor',
        'section_name' => 'Right Wing',
    ]);
    $bookRes->assertStatus(201);
    $ticketId = $bookRes->json('data.id');
    expect($bookRes->json('data.seat_key'))->toBe('ground:right:0:2');

    // 6. Second attendee trying to book the SAME seat gets 409 Conflict
    $conflictRes = $this->postJson('/api/guest-ticket', [
        'firstname' => 'Youssef',
        'lastname' => 'Mansour',
        'phone_numbers' => ['+213554445566'],
        'gender' => 'male',
        'email' => 'youssef.seat@niro.test',
        'level_id' => $level->id,
        'dawarat_id' => $dawarat->id,
        'row' => 0,
        'seat' => 2,
        'seat_key' => 'ground:right:0:2',
        'seat_label' => 'Ground Floor · Right Wing · R-A3',
    ]);
    $conflictRes->assertStatus(409);

    // 7. Public seating endpoint now exposes that booked seat
    $afterRes = $this->getJson("/api/dawarat/{$dawarat->id}/seating");
    $afterRes->assertStatus(200);
    expect(collect($afterRes->json('data.booked_seats'))->pluck('seat_key')->all())->toContain('ground:right:0:2');

    // 8. Canceling the first ticket frees the seat cleanly
    Passport::actingAs($admin, [], 'api');
    $this->withHeaders(['X-School-Id' => $school->id])
        ->deleteJson("/api/tickets/{$ticketId}/cancel", [])
        ->assertStatus(200);

    $rebookRes = $this->postJson('/api/guest-ticket', [
        'firstname' => 'Youssef',
        'lastname' => 'Mansour',
        'phone_numbers' => ['+213554445566'],
        'gender' => 'male',
        'email' => 'youssef.seat@niro.test',
        'level_id' => $level->id,
        'dawarat_id' => $dawarat->id,
        'row' => 0,
        'seat' => 2,
        'seat_key' => 'ground:right:0:2',
        'seat_label' => 'Ground Floor · Right Wing · R-A3',
    ]);
    $rebookRes->assertStatus(201);
});
