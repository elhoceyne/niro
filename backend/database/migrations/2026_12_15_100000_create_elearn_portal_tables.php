<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('elearn_whiteboards', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->index();
            $table->uuid('department_id')->nullable()->index();
            $table->uuid('host_user_id')->index();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('access_mode', 32)->default('independent_open')->index();
            $table->string('delivery_mode', 20)->default('online');
            $table->string('join_code', 16)->unique();
            $table->unsignedInteger('max_participants')->nullable()->default(30);
            $table->boolean('is_locked')->default(false);
            $table->string('status', 20)->default('active')->index();
            $table->json('viewport_json')->nullable();
            $table->unsignedBigInteger('version')->default(1);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('elearn_whiteboard_elements', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('whiteboard_id')->index();
            $table->uuid('created_by_user_id')->nullable()->index();
            $table->string('type', 32)->default('rect');
            $table->double('x')->default(0);
            $table->double('y')->default(0);
            $table->double('width')->default(0);
            $table->double('height')->default(0);
            $table->double('rotation')->default(0);
            $table->integer('z_index')->default(0);
            $table->json('props_json')->nullable();
            $table->unsignedBigInteger('version')->default(1);
            $table->boolean('is_deleted')->default(false);
            $table->timestamps();

            $table->index(['whiteboard_id', 'version'], 'el_wb_elem_version_idx');
            $table->foreign('whiteboard_id')
                ->references('id')
                ->on('elearn_whiteboards')
                ->cascadeOnDelete();
        });

        Schema::create('elearn_meetings', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->index();
            $table->uuid('department_id')->nullable()->index();
            $table->uuid('host_user_id')->index();
            $table->uuid('whiteboard_id')->nullable()->index();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('access_mode', 32)->default('independent_open')->index();
            $table->string('delivery_mode', 20)->default('online');
            $table->string('room_mode', 24)->default('interactive');
            $table->string('join_code', 16)->unique();
            $table->unsignedInteger('max_participants')->default(25);
            $table->boolean('is_locked')->default(false);
            $table->string('status', 20)->default('scheduled')->index();
            $table->timestamp('scheduled_at')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('whiteboard_id')
                ->references('id')
                ->on('elearn_whiteboards')
                ->nullOnDelete();
        });

        Schema::create('elearn_session_groups', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('session_type', 24);
            $table->uuid('session_id');
            $table->uuid('group_id')->index();
            $table->timestamps();

            $table->unique(['session_type', 'session_id', 'group_id'], 'el_sess_grp_unique');
            $table->index(['session_type', 'session_id'], 'el_sess_grp_lookup_idx');
            $table->foreign('group_id')
                ->references('id')
                ->on('groups')
                ->cascadeOnDelete();
        });

        Schema::create('elearn_session_invites', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('session_type', 24);
            $table->uuid('session_id');
            $table->uuid('user_id')->nullable()->index();
            $table->string('email')->nullable()->index();
            $table->string('role', 24)->default('editor');
            $table->uuid('invited_by_user_id');
            $table->timestamps();

            $table->index(['session_type', 'session_id'], 'el_sess_inv_lookup_idx');
        });

        Schema::create('elearn_meeting_participants', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('meeting_id')->index();
            $table->uuid('user_id')->index();
            $table->string('role', 24)->default('participant');
            $table->boolean('is_muted')->default(false);
            $table->boolean('is_camera_off')->default(false);
            $table->boolean('hand_raised')->default(false);
            $table->timestamp('joined_at')->nullable();
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamp('left_at')->nullable();
            $table->timestamps();

            $table->unique(['meeting_id', 'user_id'], 'el_meet_part_unique');
            $table->foreign('meeting_id')
                ->references('id')
                ->on('elearn_meetings')
                ->cascadeOnDelete();
        });

        Schema::create('elearn_meeting_signals', function (Blueprint $table): void {
            $table->id();
            $table->uuid('meeting_id')->index();
            $table->uuid('from_user_id')->index();
            $table->uuid('to_user_id')->nullable()->index();
            $table->string('type', 24);
            $table->json('payload_json')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['meeting_id', 'id'], 'el_meet_sig_idx');
            $table->foreign('meeting_id')
                ->references('id')
                ->on('elearn_meetings')
                ->cascadeOnDelete();
        });

        Schema::create('elearn_courses', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->index();
            $table->uuid('department_id')->nullable()->index();
            $table->uuid('created_by_user_id')->index();
            $table->string('title');
            $table->string('slug');
            $table->text('target_audience')->nullable();
            $table->longText('description')->nullable();
            $table->string('cover_image', 500)->nullable();
            $table->decimal('price', 12, 2)->default(0);
            $table->decimal('discount_price', 12, 2)->nullable();
            $table->decimal('discount_percent', 5, 2)->nullable();
            $table->string('delivery_mode', 20)->default('online');
            $table->string('status', 20)->default('draft')->index();
            $table->boolean('has_certificate')->default(false);
            $table->unsignedInteger('max_enrollments')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['school_id', 'slug'], 'el_course_school_slug_unique');
        });

        Schema::create('elearn_course_levels', function (Blueprint $table): void {
            $table->uuid('course_id');
            $table->uuid('level_id');

            $table->primary(['course_id', 'level_id'], 'el_course_level_pk');
            $table->foreign('course_id')
                ->references('id')
                ->on('elearn_courses')
                ->cascadeOnDelete();
            $table->foreign('level_id')
                ->references('id')
                ->on('levels')
                ->cascadeOnDelete();
        });

        Schema::create('elearn_course_teachers', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('course_id')->index();
            $table->uuid('teacher_id')->index();
            $table->string('cut_type', 20)->default('percentage');
            $table->decimal('cut_value', 12, 2)->default(0);
            $table->boolean('is_primary')->default(false);
            $table->timestamps();

            $table->unique(['course_id', 'teacher_id'], 'el_course_teacher_unique');
            $table->foreign('course_id')
                ->references('id')
                ->on('elearn_courses')
                ->cascadeOnDelete();
            $table->foreign('teacher_id')
                ->references('id')
                ->on('teachers')
                ->cascadeOnDelete();
        });

        Schema::create('elearn_course_sections', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('course_id')->index();
            $table->string('title');
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->foreign('course_id')
                ->references('id')
                ->on('elearn_courses')
                ->cascadeOnDelete();
        });

        Schema::create('elearn_course_lessons', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('course_id')->index();
            $table->uuid('section_id')->nullable()->index();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('content_type', 24)->default('markdown');
            $table->longText('content_md')->nullable();
            $table->string('media_path', 500)->nullable();
            $table->string('media_mime', 120)->nullable();
            $table->string('stream_url', 1000)->nullable();
            $table->json('slides_json')->nullable();
            $table->json('attachments_json')->nullable();
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->boolean('is_preview')->default(false);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->foreign('course_id')
                ->references('id')
                ->on('elearn_courses')
                ->cascadeOnDelete();
            $table->foreign('section_id')
                ->references('id')
                ->on('elearn_course_sections')
                ->nullOnDelete();
        });

        Schema::create('elearn_course_enrollments', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->index();
            $table->uuid('course_id')->index();
            $table->uuid('student_id')->nullable()->index();
            $table->uuid('user_id')->index();
            $table->decimal('original_price', 12, 2)->default(0);
            $table->decimal('discount_amount', 12, 2)->default(0);
            $table->decimal('paid_price', 12, 2)->default(0);
            $table->string('payment_method', 30)->default('cash');
            $table->string('status', 20)->default('active')->index();
            $table->decimal('progress_percent', 5, 2)->default(0);
            $table->uuid('last_lesson_id')->nullable();
            $table->timestamp('enrolled_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->unique(['course_id', 'user_id'], 'el_course_enroll_unique');
            $table->foreign('course_id')
                ->references('id')
                ->on('elearn_courses')
                ->cascadeOnDelete();
        });

        Schema::create('elearn_lesson_progress', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->index();
            $table->uuid('enrollment_id')->index();
            $table->uuid('course_id')->index();
            $table->uuid('lesson_id')->index();
            $table->uuid('user_id')->index();
            $table->double('last_position_seconds')->default(0);
            $table->double('max_reached_seconds')->default(0);
            $table->double('duration_seconds')->default(0);
            $table->unsignedInteger('current_slide')->default(0);
            $table->unsignedInteger('total_slides')->default(0);
            $table->double('scroll_percent')->default(0);
            $table->double('progress_percent')->default(0);
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('last_accessed_at')->nullable();
            $table->timestamps();

            $table->unique(['enrollment_id', 'lesson_id'], 'el_lesson_prog_unique');
            $table->foreign('enrollment_id')
                ->references('id')
                ->on('elearn_course_enrollments')
                ->cascadeOnDelete();
            $table->foreign('course_id')
                ->references('id')
                ->on('elearn_courses')
                ->cascadeOnDelete();
            $table->foreign('lesson_id')
                ->references('id')
                ->on('elearn_course_lessons')
                ->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('elearn_lesson_progress');
        Schema::dropIfExists('elearn_course_enrollments');
        Schema::dropIfExists('elearn_course_lessons');
        Schema::dropIfExists('elearn_course_sections');
        Schema::dropIfExists('elearn_course_teachers');
        Schema::dropIfExists('elearn_course_levels');
        Schema::dropIfExists('elearn_courses');
        Schema::dropIfExists('elearn_meeting_signals');
        Schema::dropIfExists('elearn_meeting_participants');
        Schema::dropIfExists('elearn_session_invites');
        Schema::dropIfExists('elearn_session_groups');
        Schema::dropIfExists('elearn_meetings');
        Schema::dropIfExists('elearn_whiteboard_elements');
        Schema::dropIfExists('elearn_whiteboards');
    }
};
