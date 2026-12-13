<?php

namespace Database\Seeders;

use App\Models\School;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(ProductionSeeder::class);

        $seedDemo = filter_var(env('SEED_DEMO_DATA', false), FILTER_VALIDATE_BOOL);
        $demoNeedsUpgrade = School::query()->where('slug', 'niro-complex')->exists()
            && ! User::query()->where('email', 'admin.niro@niro.test')->exists();

        if ($seedDemo || $demoNeedsUpgrade) {
            $this->call(DemoDataSeeder::class);
        }
    }
}
