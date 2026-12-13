<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('school_ai_agents', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('school_id')->unique()->constrained('schools')->cascadeOnDelete();
            $table->boolean('enabled')->default(true);
            $table->string('name')->default('Campus AI Assistant');
            $table->text('persona')->nullable();
            $table->text('welcome_message')->nullable();
            $table->string('model')->default('gemini-3.5-flash-lite');
            $table->string('router_model')->default('gemini-3.5-flash-lite');
            $table->json('allowed_domains')->nullable();
            $table->json('custom_faq')->nullable();
            $table->integer('monthly_token_budget')->default(500000);
            $table->integer('tokens_used_month')->default(0);
            $table->integer('requests_total')->default(0);
            $table->integer('requests_filtered_zero_token')->default(0);
            $table->float('temperature')->default(0.3);
            $table->integer('max_output_tokens')->default(450);
            $table->boolean('strict_grounding')->default(true);
            $table->string('widget_color')->nullable();
            $table->string('widget_position')->default('bottom-right');
            $table->timestamps();
        });

        Schema::create('ai_agent_sessions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('school_id')->constrained('schools')->cascadeOnDelete();
            $table->uuid('department_id')->nullable()->index();
            $table->string('visitor_key', 120)->nullable()->index();
            $table->uuid('user_id')->nullable()->index();
            $table->string('title')->nullable();
            $table->timestamps();
        });

        Schema::create('ai_agent_messages', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('session_id')->constrained('ai_agent_sessions')->cascadeOnDelete();
            $table->foreignUuid('school_id')->index();
            $table->string('role', 20);
            $table->text('content');
            $table->string('route_decision', 50)->nullable()->index();
            $table->json('routed_domains')->nullable();
            $table->json('sources')->nullable();
            $table->integer('prompt_tokens')->default(0);
            $table->integer('completion_tokens')->default(0);
            $table->integer('total_tokens')->default(0);
            $table->integer('estimated_tokens_saved')->default(0);
            $table->integer('latency_ms')->default(0);
            $table->timestamp('created_at')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('ai_agent_messages');
        Schema::dropIfExists('ai_agent_sessions');
        Schema::dropIfExists('school_ai_agents');
    }
};
