<?php

namespace Database\Seeders;

use App\Models\Department;
use App\Models\LandingPage;
use App\Models\LandingPageTemplate;
use App\Models\School;
use App\Models\User;
use App\Services\StarterLandingTemplates;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SaasDemoSeeder extends Seeder
{
    /**
     * Seed a multi-department SaaS demo tenant, global landing templates, and published pages.
     */
    public function run(): void
    {
        DB::transaction(function () {
            $owner = User::query()->where('email', 'admin@admin.com')->first()
                ?? User::query()->where('role', 'admin')->first();

            $school = School::query()->updateOrCreate(
                ['slug' => 'niro-complex'],
                [
                    'name' => 'Niro Education Complex',
                    'tagline' => 'Integrated Academic, Language, Vocational & Library Campus',
                    'description' => 'Multi-department educational institution uniting K-12 academic tutoring, CEFR language immersion, vocational career diplomas, intensive dawarat bootcamps, and an academic bookstore.',
                    'primary_color' => '#1d4ed8',
                    'secondary_color' => '#f59e0b',
                    'plan' => 'enterprise',
                    'status' => 'active',
                    'owner_id' => $owner?->id,
                    'max_departments' => 20,
                    'max_students' => 5000,
                    'settings' => [
                        'timezone' => 'Africa/Algiers',
                        'currency' => 'DZD',
                        'locale' => 'en',
                    ],
                ]
            );

            if ($owner !== null) {
                if (empty($owner->school_id)) {
                    $owner->forceFill(['school_id' => $school->id])->save();
                }

                $existingPivot = DB::table('school_user')
                    ->where('school_id', $school->id)
                    ->where('user_id', $owner->id)
                    ->first();

                if ($existingPivot === null) {
                    DB::table('school_user')->insert([
                        'id' => (string) Str::uuid(),
                        'school_id' => $school->id,
                        'user_id' => $owner->id,
                        'role' => 'owner',
                        'is_default' => true,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
            }

            // Seed global landing page templates idempotently.
            foreach (StarterLandingTemplates::allPresets() as $preset) {
                LandingPageTemplate::query()->updateOrCreate(
                    [
                        'school_id' => null,
                        'name' => $preset['name'],
                        'is_global' => true,
                    ],
                    [
                        'category' => $preset['category'],
                        'description' => $preset['description'],
                        'thumbnail' => $preset['thumbnail'],
                        'schema' => $preset['schema'],
                        'global_styles' => $preset['global_styles'],
                        'created_by' => $owner?->id,
                    ]
                );
            }

            // Seed default complex home page (school-level, department_id = null).
            $complexPreset = StarterLandingTemplates::findPreset('school-complex');
            if ($complexPreset !== null) {
                LandingPage::query()->updateOrCreate(
                    [
                        'school_id' => $school->id,
                        'department_id' => null,
                        'slug' => 'home',
                    ],
                    [
                        'title' => $school->name . ' — Home',
                        'is_home' => true,
                        'status' => 'published',
                        'published_at' => now(),
                        'draft_schema' => $complexPreset['schema'],
                        'published_schema' => $complexPreset['schema'],
                        'global_styles' => $complexPreset['global_styles'],
                        'seo' => [
                            'metaTitle' => $school->name,
                            'metaDescription' => $school->tagline,
                        ],
                        'created_by' => $owner?->id,
                        'updated_by' => $owner?->id,
                    ]
                );
            }

            // Seed the 5 core departments and a published starter landing page for each.
            foreach (StarterLandingTemplates::defaultDepartments() as $deptSpec) {
                $department = Department::query()->updateOrCreate(
                    [
                        'school_id' => $school->id,
                        'slug' => $deptSpec['slug'],
                    ],
                    [
                        'name' => $deptSpec['name'],
                        'type' => $deptSpec['type'],
                        'description' => $deptSpec['description'],
                        'icon' => $deptSpec['icon'],
                        'accent_color' => $deptSpec['accent_color'],
                        'annex_key' => $deptSpec['annex_key'],
                        'is_active' => true,
                        'sort_order' => $deptSpec['sort_order'],
                    ]
                );

                $preset = StarterLandingTemplates::findPreset($deptSpec['preset_key']);
                if ($preset !== null) {
                    LandingPage::query()->updateOrCreate(
                        [
                            'school_id' => $school->id,
                            'department_id' => $department->id,
                            'slug' => $department->slug,
                        ],
                        [
                            'title' => $department->name,
                            'is_home' => false,
                            'status' => 'published',
                            'published_at' => now(),
                            'draft_schema' => $preset['schema'],
                            'published_schema' => $preset['schema'],
                            'global_styles' => $preset['global_styles'],
                            'seo' => [
                                'metaTitle' => $department->name . ' | ' . $school->name,
                                'metaDescription' => $department->description,
                            ],
                            'created_by' => $owner?->id,
                            'updated_by' => $owner?->id,
                        ]
                    );
                }
            }
        });
    }
}
