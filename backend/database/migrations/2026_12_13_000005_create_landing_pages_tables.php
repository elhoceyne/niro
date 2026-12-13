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
        Schema::create('landing_pages', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('school_id')->constrained('schools')->cascadeOnDelete();
            $table->uuid('department_id')->nullable()->index();
            $table->string('title');
            $table->string('slug');
            $table->boolean('is_home')->default(false);
            $table->string('status')->default('draft');
            $table->timestamp('published_at')->nullable();
            $table->json('draft_schema');
            $table->json('published_schema')->nullable();
            $table->json('global_styles')->nullable();
            $table->json('seo')->nullable();
            $table->uuid('created_by')->nullable();
            $table->uuid('updated_by')->nullable();
            $table->timestamps();

            $table->unique(['school_id', 'department_id', 'slug']);
        });

        Schema::create('landing_page_revisions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('landing_page_id')->constrained('landing_pages')->cascadeOnDelete();
            $table->json('schema');
            $table->json('global_styles')->nullable();
            $table->string('label')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('landing_page_templates', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('name');
            $table->string('category')->default('page');
            $table->text('description')->nullable();
            $table->string('thumbnail')->nullable();
            $table->json('schema');
            $table->json('global_styles')->nullable();
            $table->boolean('is_global')->default(false);
            $table->uuid('created_by')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('landing_page_templates');
        Schema::dropIfExists('landing_page_revisions');
        Schema::dropIfExists('landing_pages');
    }
};
