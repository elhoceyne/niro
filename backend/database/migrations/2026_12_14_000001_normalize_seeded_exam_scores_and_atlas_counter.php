<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('answers') && Schema::hasColumn('answers', 'score')) {
            DB::table('answers')
                ->where('score', 10)
                ->update(['score' => 1]);
        }

        if (Schema::hasTable('landing_pages') && Schema::hasTable('schools')) {
            $atlasSchoolId = DB::table('schools')
                ->where('slug', 'atlas-stem')
                ->value('id');

            $pages = DB::table('landing_pages')
                ->select(['id', 'school_id', 'slug', 'draft_schema', 'published_schema'])
                ->get();

            foreach ($pages as $page) {
                $updates = [];

                foreach (['draft_schema', 'published_schema'] as $col) {
                    if (empty($page->{$col})) {
                        continue;
                    }

                    $schema = json_decode($page->{$col}, true);
                    if (! is_array($schema)) {
                        continue;
                    }

                    $changed = false;

                    array_walk_recursive($schema, static function (&$value) use (&$changed): void {
                        if ($value === 'Five Integrated Learning Departments') {
                            $value = 'Integrated Learning Departments';
                            $changed = true;
                        }
                    });

                    if (
                        $atlasSchoolId
                        && (string) $page->school_id === (string) $atlasSchoolId
                        && $page->slug === 'home'
                        && isset($schema[1]['columns'][1]['widgets'][0]['settings']['value'])
                        && (int) $schema[1]['columns'][1]['widgets'][0]['settings']['value'] === 5
                    ) {
                        $schema[1]['columns'][1]['widgets'][0]['settings']['value'] = 3;
                        $changed = true;
                    }

                    if ($changed) {
                        $updates[$col] = json_encode($schema, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                    }
                }

                if ($updates !== []) {
                    DB::table('landing_pages')
                        ->where('id', $page->id)
                        ->update($updates);
                }
            }
        }
    }

    public function down(): void
    {
        // Idempotent data normalization migration; no destructive rollback.
    }
};
