<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('amphis') || ! Schema::hasColumn('amphis', 'layout_json')) {
            return;
        }

        $seededLayout = [
            'version' => 1,
            'venueType' => 'multi_level_theater',
            'canvasWidth' => 960,
            'canvasHeight' => 600,
            'levels' => [
                [
                    'id' => 'ground',
                    'name' => 'Ground Orchestra',
                    'elevation' => 0,
                    'stage' => [
                        'x' => 300,
                        'y' => 36,
                        'width' => 360,
                        'height' => 70,
                        'shape' => 'curved',
                        'label' => 'Main Stage & Screen',
                        'rotation' => 0,
                    ],
                    'blocks' => [
                        [
                            'id' => 'vip-orchestra',
                            'name' => 'VIP Orchestra',
                            'code' => 'VIP',
                            'tier' => 'vip',
                            'color' => '#D97706',
                            'x' => 330,
                            'y' => 145,
                            'rows' => 2,
                            'cols' => 8,
                            'seatGap' => 36,
                            'rowGap' => 36,
                            'rotation' => 0,
                            'curve' => 14,
                            'rowStart' => 1,
                            'disabledSeats' => [],
                        ],
                        [
                            'id' => 'left-wing',
                            'name' => 'Left Wing',
                            'code' => 'L',
                            'tier' => 'standard',
                            'color' => '#2563EB',
                            'x' => 85,
                            'y' => 220,
                            'rows' => 4,
                            'cols' => 6,
                            'seatGap' => 34,
                            'rowGap' => 36,
                            'rotation' => -22,
                            'curve' => 12,
                            'rowStart' => 1,
                            'disabledSeats' => [],
                        ],
                        [
                            'id' => 'center-orchestra',
                            'name' => 'Center Floor',
                            'code' => 'C',
                            'tier' => 'standard',
                            'color' => '#0F766E',
                            'x' => 330,
                            'y' => 245,
                            'rows' => 4,
                            'cols' => 8,
                            'seatGap' => 36,
                            'rowGap' => 36,
                            'rotation' => 0,
                            'curve' => 18,
                            'rowStart' => 3,
                            'disabledSeats' => [],
                        ],
                        [
                            'id' => 'right-wing',
                            'name' => 'Right Wing',
                            'code' => 'R',
                            'tier' => 'standard',
                            'color' => '#2563EB',
                            'x' => 640,
                            'y' => 220,
                            'rows' => 4,
                            'cols' => 6,
                            'seatGap' => 34,
                            'rowGap' => 36,
                            'rotation' => 22,
                            'curve' => 12,
                            'rowStart' => 1,
                            'disabledSeats' => [],
                        ],
                    ],
                    'elements' => [
                        ['id' => 'el-podium', 'type' => 'podium', 'label' => 'Podium', 'x' => 455, 'y' => 112, 'width' => 50, 'height' => 24, 'rotation' => 0],
                        ['id' => 'el-ent-l', 'type' => 'entrance', 'label' => 'Gate A', 'x' => 40, 'y' => 460, 'width' => 76, 'height' => 28, 'rotation' => 0],
                        ['id' => 'el-ent-r', 'type' => 'exit', 'label' => 'Exit B', 'x' => 844, 'y' => 460, 'width' => 76, 'height' => 28, 'rotation' => 0],
                    ],
                ],
                [
                    'id' => 'balcony',
                    'name' => 'Balcony Level 2',
                    'elevation' => 1,
                    'stage' => [
                        'x' => 300,
                        'y' => 36,
                        'width' => 360,
                        'height' => 64,
                        'shape' => 'curved',
                        'label' => 'Stage View (Below)',
                        'rotation' => 0,
                    ],
                    'blocks' => [
                        [
                            'id' => 'balcony-center',
                            'name' => 'Upper Balcony',
                            'code' => 'B',
                            'tier' => 'balcony',
                            'color' => '#7C3AED',
                            'x' => 315,
                            'y' => 185,
                            'rows' => 3,
                            'cols' => 8,
                            'seatGap' => 38,
                            'rowGap' => 38,
                            'rotation' => 0,
                            'curve' => 20,
                            'rowStart' => 1,
                            'disabledSeats' => [],
                        ],
                    ],
                    'elements' => [
                        ['id' => 'el-av', 'type' => 'sound_booth', 'label' => 'AV & Lighting Booth', 'x' => 410, 'y' => 360, 'width' => 140, 'height' => 38, 'rotation' => 0],
                        ['id' => 'el-stairs-l', 'type' => 'stairs', 'label' => 'Stairs L', 'x' => 150, 'y' => 210, 'width' => 64, 'height' => 40, 'rotation' => 0],
                        ['id' => 'el-stairs-r', 'type' => 'stairs', 'label' => 'Stairs R', 'x' => 745, 'y' => 210, 'width' => 64, 'height' => 40, 'rotation' => 0],
                    ],
                ],
            ],
        ];

        DB::table('amphis')
            ->where('name', 'Grand Amphi Ibn Khaldoun')
            ->whereNull('layout_json')
            ->update([
                'venue_type' => 'multi_level_theater',
                'capacity' => 120,
                'layout_json' => json_encode($seededLayout),
            ]);
    }

    public function down(): void
    {
        // Non-destructive backfill
    }
};
