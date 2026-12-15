<?php

namespace Database\Seeders;

use App\Models\Annex;
use App\Models\LandingPageTemplate;
use App\Models\Permission;
use App\Models\PhoneNumber;
use App\Models\Room;
use App\Models\User;
use App\Models\Wallet;
use App\Services\StarterLandingTemplates;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ProductionSeeder extends Seeder
{
    /**
     * Exact permission identifiers used across the backend middleware and frontend UserForm/Sidebar.
     *
     * @var array<int, string>
     */
    public const ALL_PERMISSIONS = [
        'financials',
        'statistics',
        'news',
        'user-management',
        'users',
        'delete-users',
        'edit-users',
        'create-users',
        'teachers',
        'delete-teachers',
        'edit-teachers',
        'create-teachers',
        'students',
        'delete-students',
        'edit-students',
        'create-students',
        'parents',
        'delete-parents',
        'edit-parents',
        'create-parents',
        'department-management',
        'groups',
        'delete-groups',
        'edit-groups',
        'create-groups',
        'levels',
        'delete-levels',
        'edit-levels',
        'create-levels',
        'sessions',
        'delete-sessions',
        'edit-sessions',
        'create-sessions',
        'attendance',
        'delete-attendance',
        'edit-attendance',
        'create-attendance',
        'exams',
        'delete-exams',
        'edit-exams',
        'create-exams',
        'library-management',
        'library',
        'clients',
        'delete-clients',
        'edit-clients',
        'create-clients',
        'orders',
        'delete-orders',
        'edit-orders',
        'create-orders',
        'products',
        'delete-products',
        'edit-products',
        'create-products',
        'dawarat-management',
        'dawarat',
        'amphis',
        'delete-amphis',
        'edit-amphis',
        'create-amphis',
        'dawarat-groups',
        'delete-dawarat-groups',
        'edit-dawarat-groups',
        'create-dawarat-groups',
        'dawarat-sessions',
        'delete-dawarat-sessions',
        'edit-dawarat-sessions',
        'create-dawarat-sessions',
        'tickets',
        'delete-tickets',
        'edit-Tickets',
        'create-Tickets',
        'dawarat-attendance',
        'delete-dawarat-attendance',
        'edit-dawarat-attendance',
        'create-dawarat-attendance',
        'waiting-list',
        'delete-waiting-list',
        'edit-waiting-list',
        'create-waiting-list',
        'elearn-management',
        'elearn',
    ];

    public const DEFAULT_ANNEXES = [
        'school',
        'academy',
        'profession',
        'dawarat',
        'library',
    ];

    public const DEFAULT_ROOMS = [
        'Room A1',
        'Room A2',
        'Room B1',
        'Room B2',
        'Lab 1',
        'Language Lab 1',
    ];

    public function run(): void
    {
        DB::transaction(function (): void {
            $superadmin = User::query()->withTrashed()->updateOrCreate(
                ['email' => 'admin@admin.com'],
                [
                    'firstname' => 'Super',
                    'lastname' => 'Admin',
                    'birthplace' => 'Algiers',
                    'birthdate' => '2001-12-11',
                    'code' => 'ADM-001',
                    'gender' => 'male',
                    'address' => 'Algiers, Algeria',
                    'password' => 'admin',
                    'role' => 'admin',
                ]
            );

            $superadmin->forceFill([
                'email_verified_at' => $superadmin->email_verified_at ?? now(),
            ])->save();

            if ($superadmin->trashed()) {
                $superadmin->restore();
            }

            if (! Wallet::query()->where('user_id', $superadmin->id)->exists()) {
                $wallet = new Wallet(['balance' => 0]);
                $wallet->user_id = $superadmin->id;
                $wallet->save();
            }

            PhoneNumber::query()->firstOrCreate(
                [
                    'user_id' => $superadmin->id,
                    'value' => '+213550000001',
                ]
            );

            foreach (self::ALL_PERMISSIONS as $permissionName) {
                Permission::query()->firstOrCreate([
                    'user_id' => $superadmin->id,
                    'name' => $permissionName,
                ]);
            }

            foreach (self::DEFAULT_ANNEXES as $annexName) {
                Annex::query()->firstOrCreate(['annex' => $annexName]);
            }

            foreach (self::DEFAULT_ROOMS as $roomName) {
                Room::query()->firstOrCreate(['name' => $roomName]);
            }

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
                        'thumbnail' => null,
                        'schema' => $preset['schema'],
                        'global_styles' => $preset['global_styles'],
                        'created_by' => $superadmin->id,
                    ]
                );
            }
        });
    }
}
