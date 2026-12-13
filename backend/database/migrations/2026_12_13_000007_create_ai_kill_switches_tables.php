<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ai_kill_switches', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('scope', 20)->index(); // global | school | user
            $table->string('target_id', 120)->nullable()->index(); // user_id or visitor_key
            $table->uuid('school_id')->nullable()->index();
            $table->boolean('is_killed')->default(true);
            $table->string('reason', 500)->nullable();
            $table->boolean('auto_triggered')->default(false);
            $table->uuid('triggered_by')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
        });

        Schema::table('school_ai_agents', function (Blueprint $table) {
            $table->boolean('kill_switched')->default(false);
            $table->string('kill_switch_reason', 500)->nullable();
            $table->timestamp('kill_switched_at')->nullable();
            $table->integer('daily_token_budget')->default(50000);
            $table->integer('tokens_used_today')->default(0);
            $table->string('tokens_today_date', 10)->nullable();
            $table->integer('per_user_daily_token_limit')->default(5000);
            $table->integer('per_user_daily_request_limit')->default(30);
        });

        Schema::table('ai_agent_messages', function (Blueprint $table) {
            $table->uuid('user_id')->nullable()->index();
            $table->string('visitor_key', 120)->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('ai_agent_messages', function (Blueprint $table) {
            $table->dropColumn(['user_id', 'visitor_key']);
        });

        Schema::table('school_ai_agents', function (Blueprint $table) {
            $table->dropColumn([
                'kill_switched',
                'kill_switch_reason',
                'kill_switched_at',
                'daily_token_budget',
                'tokens_used_today',
                'tokens_today_date',
                'per_user_daily_token_limit',
                'per_user_daily_request_limit',
            ]);
        });

        Schema::dropIfExists('ai_kill_switches');
    }
};
