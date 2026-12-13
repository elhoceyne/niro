<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tables that receive a nullable school_id tenant column.
     *
     * @var array<int, string>
     */
    private array $schoolScopedTables = [
        'users',
        'levels',
        'groups',
        'amphis',
        'products',
        'orders',
        'posts',
        'expenses',
        'receipts',
        'checkouts',
        'fee_inscriptions',
        'exams',
        'tickets',
        'contacts',
    ];

    /**
     * Tables that also receive a nullable department_id column.
     *
     * @var array<int, string>
     */
    private array $departmentScopedTables = [
        'users',
        'levels',
        'groups',
        'amphis',
        'products',
        'posts',
        'exams',
    ];

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        foreach ($this->schoolScopedTables as $tableName) {
            if (! Schema::hasTable($tableName)) {
                continue;
            }

            $addSchoolId = ! Schema::hasColumn($tableName, 'school_id');
            $addDepartmentId = in_array($tableName, $this->departmentScopedTables, true)
                && ! Schema::hasColumn($tableName, 'department_id');

            if (! $addSchoolId && ! $addDepartmentId) {
                continue;
            }

            Schema::table($tableName, function (Blueprint $table) use ($addSchoolId, $addDepartmentId) {
                if ($addSchoolId) {
                    $table->uuid('school_id')->nullable()->index();
                }

                if ($addDepartmentId) {
                    $table->uuid('department_id')->nullable()->index();
                }
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        foreach ($this->schoolScopedTables as $tableName) {
            if (! Schema::hasTable($tableName)) {
                continue;
            }

            $dropDepartmentId = in_array($tableName, $this->departmentScopedTables, true)
                && Schema::hasColumn($tableName, 'department_id');
            $dropSchoolId = Schema::hasColumn($tableName, 'school_id');

            if ($dropDepartmentId) {
                Schema::table($tableName, function (Blueprint $table) use ($tableName) {
                    $table->dropIndex("{$tableName}_department_id_index");
                    $table->dropColumn('department_id');
                });
            }

            if ($dropSchoolId) {
                Schema::table($tableName, function (Blueprint $table) use ($tableName) {
                    $table->dropIndex("{$tableName}_school_id_index");
                    $table->dropColumn('school_id');
                });
            }
        }
    }
};
