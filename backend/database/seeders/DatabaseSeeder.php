<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Wallet;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        DB::transaction(function () {
            $user = User::query()->where('email', 'admin@admin.com')->first();

            if ($user === null) {
                $user = User::create([
                    'email' => 'admin@admin.com',
                    'firstname' => 'niro',
                    'lastname' => 'admin',
                    'birthplace' => 'batna',
                    'birthdate' => '11-12-2001',
                    'gender' => 'male',
                    'role' => 'admin',
                    'password' => 'admin',
                    'email_verified_at' => now(),
                ]);
                $user->wallet()->save(new Wallet());
                $user->phone_numbers()->create([
                    'value' => '0555555555',
                ]);
            } elseif ($user->email_verified_at === null) {
                $user->forceFill(['email_verified_at' => now()])->save();
            }
        });

        $this->call(SaasDemoSeeder::class);
    }
}
