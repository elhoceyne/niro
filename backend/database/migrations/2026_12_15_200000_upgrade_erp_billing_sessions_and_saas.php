<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('groups')) {
            Schema::table('groups', function (Blueprint $table): void {
                if (! Schema::hasColumn('groups', 'billing_interval')) {
                    $table->string('billing_interval', 20)->default('monthly');
                }
                if (! Schema::hasColumn('groups', 'billing_interval_count')) {
                    $table->unsignedInteger('billing_interval_count')->default(1);
                }
            });
        }

        if (Schema::hasTable('checkouts')) {
            Schema::table('checkouts', function (Blueprint $table): void {
                if (! Schema::hasColumn('checkouts', 'discount_bearer')) {
                    $table->string('discount_bearer', 20)->nullable();
                }
                if (! Schema::hasColumn('checkouts', 'discount_reason')) {
                    $table->text('discount_reason')->nullable();
                }
                if (! Schema::hasColumn('checkouts', 'exclusion_status')) {
                    $table->string('exclusion_status', 30)->default('none');
                }
            });
        }

        if (Schema::hasTable('schedule_sessions')) {
            Schema::table('schedule_sessions', function (Blueprint $table): void {
                if (! Schema::hasColumn('schedule_sessions', 'session_category')) {
                    $table->string('session_category', 30)->default('paid');
                }
                if (! Schema::hasColumn('schedule_sessions', 'original_date')) {
                    $table->date('original_date')->nullable();
                }
                if (! Schema::hasColumn('schedule_sessions', 'room_department_id')) {
                    $table->uuid('room_department_id')->nullable()->index();
                }
                if (! Schema::hasColumn('schedule_sessions', 'notes')) {
                    $table->text('notes')->nullable();
                }
            });
        }

        if (Schema::hasTable('presences')) {
            Schema::table('presences', function (Blueprint $table): void {
                if (! Schema::hasColumn('presences', 'session_category')) {
                    $table->string('session_category', 30)->default('paid');
                }
                if (! Schema::hasColumn('presences', 'original_date')) {
                    $table->date('original_date')->nullable();
                }
                if (! Schema::hasColumn('presences', 'notes')) {
                    $table->text('notes')->nullable();
                }
            });
        }

        if (Schema::hasTable('presence_student')) {
            Schema::table('presence_student', function (Blueprint $table): void {
                if (! Schema::hasColumn('presence_student', 'attendance_mode')) {
                    $table->string('attendance_mode', 30)->default('regular');
                }
                if (! Schema::hasColumn('presence_student', 'source_group_id')) {
                    $table->uuid('source_group_id')->nullable()->index();
                }
            });
        }

        if (Schema::hasTable('departments')) {
            Schema::table('departments', function (Blueprint $table): void {
                if (! Schema::hasColumn('departments', 'location_type')) {
                    $table->string('location_type', 20)->default('physical');
                }
                if (! Schema::hasColumn('departments', 'is_default')) {
                    $table->boolean('is_default')->default(false);
                }
            });
        }

        if (Schema::hasTable('exams')) {
            Schema::table('exams', function (Blueprint $table): void {
                if (! Schema::hasColumn('exams', 'course_id')) {
                    $table->uuid('course_id')->nullable()->index();
                }
                if (! Schema::hasColumn('exams', 'exam_format')) {
                    $table->string('exam_format', 20)->default('mixed');
                }
            });
        }

        if (! Schema::hasTable('niro_subscription_plans')) {
            Schema::create('niro_subscription_plans', function (Blueprint $table): void {
                $table->uuid('id')->primary();
                $table->string('code', 50)->unique();
                $table->string('name');
                $table->text('description')->nullable();
                $table->unsignedBigInteger('monthly_price')->default(0);
                $table->unsignedBigInteger('annual_price')->default(0);
                $table->unsignedTinyInteger('annual_discount_percent')->default(20);
                $table->unsignedInteger('max_departments')->nullable();
                $table->unsignedInteger('max_students')->nullable();
                $table->unsignedInteger('max_groups')->nullable();
                $table->unsignedInteger('max_products')->nullable();
                $table->unsignedInteger('max_dawarat')->nullable();
                $table->json('features')->nullable();
                $table->boolean('is_active')->default(true);
                $table->unsignedInteger('sort_order')->default(0);
                $table->timestamps();
            });

            $now = now();
            DB::table('niro_subscription_plans')->insert([
                [
                    'id' => (string) Str::uuid(),
                    'code' => 'starter',
                    'name' => 'Starter',
                    'description' => 'Single department management with core school, library, and dawarat tools.',
                    'monthly_price' => 8900,
                    'annual_price' => 85440,
                    'annual_discount_percent' => 20,
                    'max_departments' => 1,
                    'max_students' => 250,
                    'max_groups' => 25,
                    'max_products' => 60,
                    'max_dawarat' => 6,
                    'features' => json_encode(['online_exams' => false, 'elearn' => false, 'library' => true, 'dawarat' => true, 'ai_agent' => false, 'parent_portal' => true]),
                    'is_active' => true,
                    'sort_order' => 1,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'id' => (string) Str::uuid(),
                    'code' => 'pro',
                    'name' => 'Growth',
                    'description' => 'Up to 3 departments with online exams, wallets, and advanced payouts.',
                    'monthly_price' => 19900,
                    'annual_price' => 191040,
                    'annual_discount_percent' => 20,
                    'max_departments' => 3,
                    'max_students' => 1200,
                    'max_groups' => 120,
                    'max_products' => 300,
                    'max_dawarat' => 30,
                    'features' => json_encode(['online_exams' => true, 'elearn' => false, 'library' => true, 'dawarat' => true, 'ai_agent' => true, 'parent_portal' => true]),
                    'is_active' => true,
                    'sort_order' => 2,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'id' => (string) Str::uuid(),
                    'code' => 'elearn',
                    'name' => 'E-Learn Suite',
                    'description' => 'Full interactive whiteboards, WebRTC meetings, self-paced courses, and online exams.',
                    'monthly_price' => 24900,
                    'annual_price' => 239040,
                    'annual_discount_percent' => 20,
                    'max_departments' => 5,
                    'max_students' => 2500,
                    'max_groups' => 200,
                    'max_products' => 500,
                    'max_dawarat' => 60,
                    'features' => json_encode(['online_exams' => true, 'elearn' => true, 'library' => true, 'dawarat' => true, 'ai_agent' => true, 'parent_portal' => true]),
                    'is_active' => true,
                    'sort_order' => 3,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'id' => (string) Str::uuid(),
                    'code' => 'enterprise',
                    'name' => 'Enterprise',
                    'description' => 'Unlimited departments, multi-branch rooms, full ERP & E-Learn capabilities.',
                    'monthly_price' => 45000,
                    'annual_price' => 432000,
                    'annual_discount_percent' => 20,
                    'max_departments' => 999,
                    'max_students' => 50000,
                    'max_groups' => 5000,
                    'max_products' => 10000,
                    'max_dawarat' => 1000,
                    'features' => json_encode(['online_exams' => true, 'elearn' => true, 'library' => true, 'dawarat' => true, 'ai_agent' => true, 'parent_portal' => true]),
                    'is_active' => true,
                    'sort_order' => 4,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
            ]);
        }

        if (! Schema::hasTable('niro_system_expenses')) {
            Schema::create('niro_system_expenses', function (Blueprint $table): void {
                $table->uuid('id')->primary();
                $table->string('title');
                $table->string('category', 40)->default('operations');
                $table->string('recurrence', 20)->default('one_time');
                $table->unsignedBigInteger('amount')->default(0);
                $table->date('due_date');
                $table->timestamp('paid_at')->nullable();
                $table->string('status', 20)->default('pending');
                $table->uuid('employee_user_id')->nullable()->index();
                $table->uuid('recorded_by')->nullable()->index();
                $table->string('payment_method', 30)->default('bank_transfer');
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('niro_employee_schools')) {
            Schema::create('niro_employee_schools', function (Blueprint $table): void {
                $table->uuid('id')->primary();
                $table->uuid('employee_user_id')->index();
                $table->uuid('school_id')->index();
                $table->string('role_note')->nullable();
                $table->uuid('assigned_by')->nullable();
                $table->timestamps();

                $table->unique(['employee_user_id', 'school_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('niro_employee_schools');
        Schema::dropIfExists('niro_system_expenses');
        Schema::dropIfExists('niro_subscription_plans');

        if (Schema::hasTable('exams')) {
            Schema::table('exams', function (Blueprint $table): void {
                $cols = array_values(array_filter(['course_id', 'exam_format'], fn (string $c) => Schema::hasColumn('exams', $c)));
                if ($cols !== []) {
                    $table->dropColumn($cols);
                }
            });
        }

        if (Schema::hasTable('departments')) {
            Schema::table('departments', function (Blueprint $table): void {
                $cols = array_values(array_filter(['location_type', 'is_default'], fn (string $c) => Schema::hasColumn('departments', $c)));
                if ($cols !== []) {
                    $table->dropColumn($cols);
                }
            });
        }

        if (Schema::hasTable('presence_student')) {
            Schema::table('presence_student', function (Blueprint $table): void {
                $cols = array_values(array_filter(['attendance_mode', 'source_group_id'], fn (string $c) => Schema::hasColumn('presence_student', $c)));
                if ($cols !== []) {
                    $table->dropColumn($cols);
                }
            });
        }

        if (Schema::hasTable('presences')) {
            Schema::table('presences', function (Blueprint $table): void {
                $cols = array_values(array_filter(['session_category', 'original_date', 'notes'], fn (string $c) => Schema::hasColumn('presences', $c)));
                if ($cols !== []) {
                    $table->dropColumn($cols);
                }
            });
        }

        if (Schema::hasTable('schedule_sessions')) {
            Schema::table('schedule_sessions', function (Blueprint $table): void {
                $cols = array_values(array_filter(['session_category', 'original_date', 'room_department_id', 'notes'], fn (string $c) => Schema::hasColumn('schedule_sessions', $c)));
                if ($cols !== []) {
                    $table->dropColumn($cols);
                }
            });
        }

        if (Schema::hasTable('checkouts')) {
            Schema::table('checkouts', function (Blueprint $table): void {
                $cols = array_values(array_filter(['discount_bearer', 'discount_reason', 'exclusion_status'], fn (string $c) => Schema::hasColumn('checkouts', $c)));
                if ($cols !== []) {
                    $table->dropColumn($cols);
                }
            });
        }

        if (Schema::hasTable('groups')) {
            Schema::table('groups', function (Blueprint $table): void {
                $cols = array_values(array_filter(['billing_interval', 'billing_interval_count'], fn (string $c) => Schema::hasColumn('groups', $c)));
                if ($cols !== []) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
