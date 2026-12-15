<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('schools')) {
            Schema::table('schools', function (Blueprint $table): void {
                if (! Schema::hasColumn('schools', 'billing_cycle')) {
                    $table->string('billing_cycle', 20)->default('monthly');
                }
                if (! Schema::hasColumn('schools', 'subscription_starts_at')) {
                    $table->timestamp('subscription_starts_at')->nullable();
                }
                if (! Schema::hasColumn('schools', 'subscription_ends_at')) {
                    $table->timestamp('subscription_ends_at')->nullable();
                }
                if (! Schema::hasColumn('schools', 'applied_discount_percent')) {
                    $table->unsignedTinyInteger('applied_discount_percent')->default(0);
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('schools')) {
            Schema::table('schools', function (Blueprint $table): void {
                $cols = array_values(array_filter(
                    ['billing_cycle', 'subscription_starts_at', 'subscription_ends_at', 'applied_discount_percent'],
                    fn (string $c) => Schema::hasColumn('schools', $c)
                ));
                if ($cols !== []) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
