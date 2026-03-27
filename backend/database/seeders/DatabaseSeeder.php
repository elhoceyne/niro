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
            $user = User::create([
                'email' => 'admin@admin.com',
                'firstname' => 'numidia',
                'lastname' => 'admin',
                'birthplace' => 'batna',
                'birthdate' => '11-12-2001',
                'gender' => 'male',
                'role' => "admin",
                'password' => 'admin',

            ]);
            $user->wallet()->save(new Wallet());
            $user->phone_number()->create([
                'value' => '0555555555',
            ]);
        });
    }
}
