<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $indexes = Schema::getIndexes('levels');

        foreach ($indexes as $index) {
            if (! ($index['unique'] ?? false)) {
                continue;
            }
            $columns = $index['columns'] ?? [];
            sort($columns);
            if ($columns === ['education', 'specialty', 'year']) {
                Schema::table('levels', function (Blueprint $table) use ($index) {
                    $table->dropUnique($index['name']);
                });
            }
        }

        $hasScoped = collect(Schema::getIndexes('levels'))
            ->contains(fn ($index) => ($index['name'] ?? '') === 'levels_school_education_year_specialty_unique');

        if (! $hasScoped) {
            Schema::table('levels', function (Blueprint $table) {
                $table->unique(
                    ['school_id', 'education', 'year', 'specialty'],
                    'levels_school_education_year_specialty_unique'
                );
            });
        }
    }

    public function down(): void
    {
        $hasScoped = collect(Schema::getIndexes('levels'))
            ->contains(fn ($index) => ($index['name'] ?? '') === 'levels_school_education_year_specialty_unique');

        if ($hasScoped) {
            Schema::table('levels', function (Blueprint $table) {
                $table->dropUnique('levels_school_education_year_specialty_unique');
            });
        }

        Schema::table('levels', function (Blueprint $table) {
            $table->unique(['education', 'year', 'specialty'], 'levels_education_year_specialty_unique');
        });
    }
};
