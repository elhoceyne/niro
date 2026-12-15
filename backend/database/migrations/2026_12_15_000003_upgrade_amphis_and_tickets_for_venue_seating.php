<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('amphis')) {
            Schema::table('amphis', function (Blueprint $table) {
                if (! Schema::hasColumn('amphis', 'venue_type')) {
                    $table->string('venue_type', 40)->default('amphitheater')->after('name');
                }
                if (! Schema::hasColumn('amphis', 'layout_json')) {
                    $table->json('layout_json')->nullable()->after('nb_rows');
                }
            });
        }

        if (Schema::hasTable('tickets')) {
            Schema::table('tickets', function (Blueprint $table) {
                if (! Schema::hasColumn('tickets', 'seat_key')) {
                    $table->string('seat_key', 120)->nullable()->after('seat');
                    $table->index(['dawarat_id', 'seat_key'], 'tickets_dawarat_seat_key_idx');
                }
                if (! Schema::hasColumn('tickets', 'seat_label')) {
                    $table->string('seat_label', 160)->nullable()->after('seat_key');
                }
                if (! Schema::hasColumn('tickets', 'level_name')) {
                    $table->string('level_name', 80)->nullable()->after('seat_label');
                }
                if (! Schema::hasColumn('tickets', 'section_name')) {
                    $table->string('section_name', 80)->nullable()->after('level_name');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('tickets')) {
            Schema::table('tickets', function (Blueprint $table) {
                foreach (['section_name', 'level_name', 'seat_label', 'seat_key'] as $col) {
                    if (Schema::hasColumn('tickets', $col)) {
                        if ($col === 'seat_key') {
                            $table->dropIndex('tickets_dawarat_seat_key_idx');
                        }
                        $table->dropColumn($col);
                    }
                }
            });
        }

        if (Schema::hasTable('amphis')) {
            Schema::table('amphis', function (Blueprint $table) {
                foreach (['layout_json', 'venue_type'] as $col) {
                    if (Schema::hasColumn('amphis', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
