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
        if (! Schema::hasTable('school_user')) {
            return;
        }

        Schema::table('school_user', function (Blueprint $table): void {
            if (! Schema::hasColumn('school_user', 'level_id')) {
                $table->uuid('level_id')->nullable()->index()->after('department_id');
            }
            if (! Schema::hasColumn('school_user', 'percentage')) {
                $table->decimal('percentage', 5, 2)->nullable()->after('role');
            }
        });

        // Idempotently backfill school_user pivot rows for all existing users linked via users.school_id.
        $users = DB::table('users')
            ->leftJoin('students', 'students.user_id', '=', 'users.id')
            ->leftJoin('teachers', 'teachers.user_id', '=', 'users.id')
            ->whereNotNull('users.school_id')
            ->select([
                'users.id as user_id',
                'users.school_id',
                'users.department_id',
                'users.role',
                'students.level_id as student_level_id',
                'teachers.percentage as teacher_percentage',
            ])
            ->get();

        foreach ($users as $row) {
            $exists = DB::table('school_user')
                ->where('school_id', $row->school_id)
                ->where('user_id', $row->user_id)
                ->exists();

            if (! $exists) {
                DB::table('school_user')->insert([
                    'id' => (string) Str::uuid(),
                    'school_id' => $row->school_id,
                    'user_id' => $row->user_id,
                    'department_id' => $row->department_id,
                    'level_id' => $row->student_level_id,
                    'role' => $row->role ?: 'member',
                    'percentage' => $row->teacher_percentage,
                    'is_default' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('school_user')) {
            return;
        }

        Schema::table('school_user', function (Blueprint $table): void {
            if (Schema::hasColumn('school_user', 'level_id')) {
                $table->dropIndex(['level_id']);
                $table->dropColumn('level_id');
            }
            if (Schema::hasColumn('school_user', 'percentage')) {
                $table->dropColumn('percentage');
            }
        });
    }
};
