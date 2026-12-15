<?php

namespace Database\Seeders;

use App\Models\Amphi;
use App\Models\Answer;
use App\Models\Checkout;
use App\Models\Choice;
use App\Models\Client;
use App\Models\Contact;
use App\Models\Department;
use App\Models\ELearnCourse;
use App\Models\ELearnCourseLesson;
use App\Models\ELearnCourseSection;
use App\Models\ELearnCourseTeacher;
use App\Models\ELearnMeeting;
use App\Models\ELearnWhiteboard;
use App\Models\ELearnWhiteboardElement;
use App\Models\Exam;
use App\Models\Expense;
use App\Models\FeeInscription;
use App\Models\Group;
use App\Models\LandingPage;
use App\Models\Level;
use App\Models\Mark;
use App\Models\MarkSheet;
use App\Models\Notification;
use App\Models\Order;
use App\Models\Permission;
use App\Models\PhoneNumber;
use App\Models\Post;
use App\Models\Presence;
use App\Models\Product;
use App\Models\Question;
use App\Models\Receipt;
use App\Models\ReceiptService;
use App\Models\School;
use App\Models\SchoolAiAgent;
use App\Models\Section;
use App\Models\Session as ScheduleSession;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\Teacher;
use App\Models\Ticket;
use App\Models\Transaction;
use App\Models\User;
use App\Models\Wallet;
use App\Services\StarterLandingTemplates;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DemoDataSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(ProductionSeeder::class);

        DB::transaction(function (): void {
            $superadmin = User::query()->where('email', 'admin@admin.com')->firstOrFail();

            [$school1, $depts1] = $this->seedSchoolOne($superadmin);
            [$school2, $depts2] = $this->seedSchoolTwo($superadmin);

            $superadmin->forceFill([
                'school_id' => $school1->id,
                'department_id' => $depts1['school']->id,
            ])->save();

            // -----------------------------------------------------------------
            // Per-School Admins (2 — scoped to 1 school each with full permissions)
            // -----------------------------------------------------------------
            $schoolAdminSpecs = [
                [
                    'email' => 'admin.niro@niro.test',
                    'firstname' => 'Nadia',
                    'lastname' => 'Director',
                    'birthplace' => 'Algiers',
                    'birthdate' => '1986-03-14',
                    'code' => 'SADM-001',
                    'gender' => 'female',
                    'address' => 'Hydra, Algiers',
                    'phone' => '+213550000101',
                    'school' => $school1,
                    'dept' => $depts1['school'],
                ],
                [
                    'email' => 'admin.atlas@niro.test',
                    'firstname' => 'Rami',
                    'lastname' => 'Director',
                    'birthplace' => 'Oran',
                    'birthdate' => '1985-08-22',
                    'code' => 'SADM-002',
                    'gender' => 'male',
                    'address' => 'Bir Mourad Rais, Algiers',
                    'phone' => '+213550000102',
                    'school' => $school2,
                    'dept' => $depts2['school'],
                ],
            ];

            foreach ($schoolAdminSpecs as $spec) {
                $schoolAdmin = $this->upsertUser([
                    'email' => $spec['email'],
                    'firstname' => $spec['firstname'],
                    'lastname' => $spec['lastname'],
                    'birthplace' => $spec['birthplace'],
                    'birthdate' => $spec['birthdate'],
                    'code' => $spec['code'],
                    'gender' => $spec['gender'],
                    'address' => $spec['address'],
                    'role' => 'employee',
                ], $spec['phone'], 0, $spec['school'], 'admin', $spec['dept']);

                foreach (ProductionSeeder::ALL_PERMISSIONS as $perm) {
                    Permission::query()->firstOrCreate([
                        'user_id' => $schoolAdmin->id,
                        'name' => $perm,
                    ]);
                }
            }

            // -----------------------------------------------------------------
            // Employees (2)
            // -----------------------------------------------------------------
            $emp1 = $this->upsertUser([
                'email' => 'sarah.manager@niro.test',
                'firstname' => 'Sarah',
                'lastname' => 'Benali',
                'birthplace' => 'Algiers',
                'birthdate' => '1993-04-18',
                'code' => 'EMP-001',
                'gender' => 'female',
                'address' => 'Hydra, Algiers',
                'role' => 'employee',
            ], '+213551000101', 0, $school1, 'employee', $depts1['school']);

            foreach ([
                'financials', 'statistics', 'news',
                'users', 'teachers', 'students', 'parents',
                'department-management', 'groups', 'levels', 'sessions', 'attendance', 'exams',
                'library-management', 'library', 'clients', 'orders', 'products',
                'dawarat-management', 'dawarat', 'amphis', 'dawarat-groups', 'dawarat-sessions', 'tickets', 'dawarat-attendance', 'waiting-list',
                'elearn-management', 'elearn',
            ] as $perm) {
                Permission::query()->firstOrCreate(['user_id' => $emp1->id, 'name' => $perm]);
            }

            $emp2 = $this->upsertUser([
                'email' => 'karim.coordinator@niro.test',
                'firstname' => 'Karim',
                'lastname' => 'Haddad',
                'birthplace' => 'Oran',
                'birthdate' => '1995-09-22',
                'code' => 'EMP-002',
                'gender' => 'male',
                'address' => 'Sidi Yahia, Algiers',
                'role' => 'employee',
            ], '+213551000102', 0, $school1, 'employee', $depts1['academy']);

            foreach ([
                'news', 'user-management', 'teachers', 'students', 'parents',
                'department-management', 'groups', 'levels', 'sessions', 'attendance', 'exams',
            ] as $perm) {
                Permission::query()->firstOrCreate(['user_id' => $emp2->id, 'name' => $perm]);
            }

            // -----------------------------------------------------------------
            // Teachers (5: 4 in school1, 1 in school2)
            // -----------------------------------------------------------------
            $teacherSpecs = [
                ['email' => 'amine.mansouri@niro.test', 'first' => 'Amine', 'last' => 'Mansouri', 'gender' => 'male', 'code' => 'TCH-001', 'phone' => '+213552000201', 'wallet' => 45000, 'pct' => 70, 'modules' => 'Mathematics|Physics', 'levels' => 'High School|Middle School', 'school' => $school1, 'dept' => $depts1['school']],
                ['email' => 'claire.dubois@niro.test', 'first' => 'Claire', 'last' => 'Dubois', 'gender' => 'female', 'code' => 'TCH-002', 'phone' => '+213552000202', 'wallet' => 38000, 'pct' => 65, 'modules' => 'French|IELTS English', 'levels' => 'CEFR B1|CEFR B2|CEFR C1', 'school' => $school1, 'dept' => $depts1['academy']],
                ['email' => 'youssef.khelifi@niro.test', 'first' => 'Youssef', 'last' => 'Khelifi', 'gender' => 'male', 'code' => 'TCH-003', 'phone' => '+213552000203', 'wallet' => 52000, 'pct' => 75, 'modules' => 'Full-Stack Web|Python Data', 'levels' => 'Bootcamp|Certificate', 'school' => $school1, 'dept' => $depts1['profession']],
                ['email' => 'nadia.zerrouki@niro.test', 'first' => 'Nadia', 'last' => 'Zerrouki', 'gender' => 'female', 'code' => 'TCH-004', 'phone' => '+213552000204', 'wallet' => 29000, 'pct' => 60, 'modules' => 'Biology|Chemistry', 'levels' => 'High School', 'school' => $school1, 'dept' => $depts1['dawarat']],
                ['email' => 'tarek.belkacem@niro.test', 'first' => 'Tarek', 'last' => 'Belkacem', 'gender' => 'male', 'code' => 'TCH-005', 'phone' => '+213552000205', 'wallet' => 34000, 'pct' => 70, 'modules' => 'Robotics|Algorithms', 'levels' => 'STEM Honors', 'school' => $school2, 'dept' => $depts2['school']],
            ];

            $teachers = [];
            foreach ($teacherSpecs as $spec) {
                $user = $this->upsertUser([
                    'email' => $spec['email'],
                    'firstname' => $spec['first'],
                    'lastname' => $spec['last'],
                    'birthplace' => 'Algiers',
                    'birthdate' => '1988-06-14',
                    'code' => $spec['code'],
                    'gender' => $spec['gender'],
                    'address' => 'Algiers',
                    'role' => 'teacher',
                ], $spec['phone'], $spec['wallet'], $spec['school'], 'teacher', $spec['dept']);

                $teacher = Teacher::query()->where('user_id', $user->id)->first() ?? new Teacher();
                $teacher->forceFill([
                    'user_id' => $user->id,
                    'percentage' => $spec['pct'],
                    'modules' => $spec['modules'],
                    'levels' => $spec['levels'],
                ])->save();

                $teachers[$spec['code']] = ['user' => $user, 'teacher' => $teacher];
            }

            // -----------------------------------------------------------------
            // Parents / Supervisors (3)
            // -----------------------------------------------------------------
            $parentSpecs = [
                ['email' => 'mourad.parent@niro.test', 'first' => 'Mourad', 'last' => 'Bouzid', 'gender' => 'male', 'code' => 'PAR-001', 'phone' => '+213553000301', 'wallet' => 12000, 'school' => $school1],
                ['email' => 'samira.parent@niro.test', 'first' => 'Samira', 'last' => 'Cherif', 'gender' => 'female', 'code' => 'PAR-002', 'phone' => '+213553000302', 'wallet' => 15000, 'school' => $school1],
                ['email' => 'farid.parent@niro.test', 'first' => 'Farid', 'last' => 'Hamidi', 'gender' => 'male', 'code' => 'PAR-003', 'phone' => '+213553000303', 'wallet' => 8000, 'school' => $school2],
            ];

            $parents = [];
            foreach ($parentSpecs as $spec) {
                $user = $this->upsertUser([
                    'email' => $spec['email'],
                    'firstname' => $spec['first'],
                    'lastname' => $spec['last'],
                    'birthplace' => 'Algiers',
                    'birthdate' => '1978-03-11',
                    'code' => $spec['code'],
                    'gender' => $spec['gender'],
                    'address' => 'Ben Aknoun, Algiers',
                    'role' => 'parent',
                ], $spec['phone'], $spec['wallet'], $spec['school'], 'parent');

                $supervisor = Supervisor::query()->where('user_id', $user->id)->first() ?? new Supervisor();
                $supervisor->forceFill(['user_id' => $user->id])->save();

                $parents[$spec['code']] = ['user' => $user, 'supervisor' => $supervisor];
            }

            // -----------------------------------------------------------------
            // Levels (6 unique combinations)
            // -----------------------------------------------------------------
            $levelSpecs = [
                ['key' => 'hs3-sci', 'education' => 'High School', 'year' => 3, 'specialty' => 'Experimental Sciences', 'school' => $school1, 'dept' => $depts1['school']],
                ['key' => 'hs3-math', 'education' => 'High School', 'year' => 3, 'specialty' => 'Mathematics', 'school' => $school1, 'dept' => $depts1['school']],
                ['key' => 'ms4-gen', 'education' => 'Middle School', 'year' => 4, 'specialty' => 'General Track', 'school' => $school1, 'dept' => $depts1['school']],
                ['key' => 'cefr-b2', 'education' => 'Language Academy', 'year' => 2, 'specialty' => 'CEFR B2', 'school' => $school1, 'dept' => $depts1['academy']],
                ['key' => 'voc-web', 'education' => 'Vocational Track', 'year' => 1, 'specialty' => 'Full-Stack Web Engineering', 'school' => $school1, 'dept' => $depts1['profession']],
                ['key' => 'stem-hon', 'education' => 'STEM Olympiad', 'year' => 3, 'specialty' => 'STEM Honors', 'school' => $school2, 'dept' => $depts2['school']],
            ];

            $levels = [];
            foreach ($levelSpecs as $spec) {
                $levels[$spec['key']] = Level::withoutTenantScope()->updateOrCreate(
                    [
                        'education' => $spec['education'],
                        'year' => $spec['year'],
                        'specialty' => $spec['specialty'],
                    ],
                    [
                        'school_id' => $spec['school']->id,
                        'department_id' => $spec['dept']->id,
                    ]
                );
            }

            // -----------------------------------------------------------------
            // Students (10: 8 in school1, 2 in school2)
            // -----------------------------------------------------------------
            $studentSpecs = [
                ['email' => 'lina.student@niro.test', 'first' => 'Lina', 'last' => 'Bouzid', 'gender' => 'female', 'code' => 'STD-001', 'phone' => '+213554000401', 'wallet' => 6500, 'level' => 'hs3-sci', 'parent' => 'PAR-001', 'school' => $school1, 'dept' => $depts1['school']],
                ['email' => 'yanis.student@niro.test', 'first' => 'Yanis', 'last' => 'Bouzid', 'gender' => 'male', 'code' => 'STD-002', 'phone' => '+213554000402', 'wallet' => 4000, 'level' => 'hs3-math', 'parent' => 'PAR-001', 'school' => $school1, 'dept' => $depts1['school']],
                ['email' => 'ines.student@niro.test', 'first' => 'Ines', 'last' => 'Cherif', 'gender' => 'female', 'code' => 'STD-003', 'phone' => '+213554000403', 'wallet' => 9200, 'level' => 'hs3-sci', 'parent' => 'PAR-002', 'school' => $school1, 'dept' => $depts1['school']],
                ['email' => 'mehdi.student@niro.test', 'first' => 'Mehdi', 'last' => 'Cherif', 'gender' => 'male', 'code' => 'STD-004', 'phone' => '+213554000404', 'wallet' => 3000, 'level' => 'ms4-gen', 'parent' => 'PAR-002', 'school' => $school1, 'dept' => $depts1['school']],
                ['email' => 'ryma.student@niro.test', 'first' => 'Ryma', 'last' => 'Taleb', 'gender' => 'female', 'code' => 'STD-005', 'phone' => '+213554000405', 'wallet' => 5500, 'level' => 'cefr-b2', 'parent' => 'PAR-001', 'school' => $school1, 'dept' => $depts1['academy']],
                ['email' => 'adam.student@niro.test', 'first' => 'Adam', 'last' => 'Brahimi', 'gender' => 'male', 'code' => 'STD-006', 'phone' => '+213554000406', 'wallet' => 7000, 'level' => 'cefr-b2', 'parent' => null, 'school' => $school1, 'dept' => $depts1['academy']],
                ['email' => 'sara.student@niro.test', 'first' => 'Sara', 'last' => 'Meziane', 'gender' => 'female', 'code' => 'STD-007', 'phone' => '+213554000407', 'wallet' => 11000, 'level' => 'voc-web', 'parent' => null, 'school' => $school1, 'dept' => $depts1['profession']],
                ['email' => 'walid.student@niro.test', 'first' => 'Walid', 'last' => 'Saidi', 'gender' => 'male', 'code' => 'STD-008', 'phone' => '+213554000408', 'wallet' => 2500, 'level' => 'voc-web', 'parent' => null, 'school' => $school1, 'dept' => $depts1['profession']],
                ['email' => 'maya.student@niro.test', 'first' => 'Maya', 'last' => 'Hamidi', 'gender' => 'female', 'code' => 'STD-009', 'phone' => '+213554000409', 'wallet' => 8400, 'level' => 'stem-hon', 'parent' => 'PAR-003', 'school' => $school2, 'dept' => $depts2['school']],
                ['email' => 'ilias.student@niro.test', 'first' => 'Ilias', 'last' => 'Rahmani', 'gender' => 'male', 'code' => 'STD-010', 'phone' => '+213554000410', 'wallet' => 6100, 'level' => 'stem-hon', 'parent' => 'PAR-003', 'school' => $school2, 'dept' => $depts2['school']],
            ];

            $students = [];
            foreach ($studentSpecs as $spec) {
                $parentUserId = $spec['parent'] ? $parents[$spec['parent']]['user']->id : null;
                $supervisorId = $spec['parent'] ? $parents[$spec['parent']]['supervisor']->id : null;

                $user = $this->upsertUser([
                    'email' => $spec['email'],
                    'firstname' => $spec['first'],
                    'lastname' => $spec['last'],
                    'birthplace' => 'Algiers',
                    'birthdate' => '2007-05-19',
                    'code' => $spec['code'],
                    'gender' => $spec['gender'],
                    'address' => 'Algiers',
                    'role' => 'student',
                    'user_id' => $parentUserId,
                ], $spec['phone'], $spec['wallet'], $spec['school'], 'student', $spec['dept']);

                $student = Student::query()->where('user_id', $user->id)->first() ?? new Student();
                $student->forceFill([
                    'user_id' => $user->id,
                    'level_id' => $levels[$spec['level']]->id,
                    'supervisor_id' => $supervisorId,
                ])->save();

                $students[$spec['code']] = ['user' => $user, 'student' => $student, 'level' => $levels[$spec['level']]];
            }

            // -----------------------------------------------------------------
            // Amphitheaters + Sections (2)
            // -----------------------------------------------------------------
            $amphi1Layout = [
                'version' => 1,
                'venueType' => 'multi_level_theater',
                'canvasWidth' => 960,
                'canvasHeight' => 600,
                'levels' => [
                    [
                        'id' => 'ground',
                        'name' => 'Ground Orchestra',
                        'elevation' => 0,
                        'stage' => [
                            'x' => 300,
                            'y' => 36,
                            'width' => 360,
                            'height' => 70,
                            'shape' => 'curved',
                            'label' => 'Main Stage & Screen',
                            'rotation' => 0,
                        ],
                        'blocks' => [
                            [
                                'id' => 'vip-orchestra',
                                'name' => 'VIP Orchestra',
                                'code' => 'VIP',
                                'tier' => 'vip',
                                'color' => '#D97706',
                                'x' => 330,
                                'y' => 145,
                                'rows' => 2,
                                'cols' => 8,
                                'seatGap' => 36,
                                'rowGap' => 36,
                                'rotation' => 0,
                                'curve' => 14,
                                'rowStart' => 1,
                                'disabledSeats' => [],
                            ],
                            [
                                'id' => 'left-wing',
                                'name' => 'Left Wing',
                                'code' => 'L',
                                'tier' => 'standard',
                                'color' => '#2563EB',
                                'x' => 85,
                                'y' => 220,
                                'rows' => 4,
                                'cols' => 6,
                                'seatGap' => 34,
                                'rowGap' => 36,
                                'rotation' => -22,
                                'curve' => 12,
                                'rowStart' => 1,
                                'disabledSeats' => [],
                            ],
                            [
                                'id' => 'center-orchestra',
                                'name' => 'Center Floor',
                                'code' => 'C',
                                'tier' => 'standard',
                                'color' => '#0F766E',
                                'x' => 330,
                                'y' => 245,
                                'rows' => 4,
                                'cols' => 8,
                                'seatGap' => 36,
                                'rowGap' => 36,
                                'rotation' => 0,
                                'curve' => 18,
                                'rowStart' => 3,
                                'disabledSeats' => [],
                            ],
                            [
                                'id' => 'right-wing',
                                'name' => 'Right Wing',
                                'code' => 'R',
                                'tier' => 'standard',
                                'color' => '#2563EB',
                                'x' => 640,
                                'y' => 220,
                                'rows' => 4,
                                'cols' => 6,
                                'seatGap' => 34,
                                'rowGap' => 36,
                                'rotation' => 22,
                                'curve' => 12,
                                'rowStart' => 1,
                                'disabledSeats' => [],
                            ],
                        ],
                        'elements' => [
                            ['id' => 'el-podium', 'type' => 'podium', 'label' => 'Podium', 'x' => 455, 'y' => 112, 'width' => 50, 'height' => 24, 'rotation' => 0],
                            ['id' => 'el-ent-l', 'type' => 'entrance', 'label' => 'Gate A', 'x' => 40, 'y' => 460, 'width' => 76, 'height' => 28, 'rotation' => 0],
                            ['id' => 'el-ent-r', 'type' => 'exit', 'label' => 'Exit B', 'x' => 844, 'y' => 460, 'width' => 76, 'height' => 28, 'rotation' => 0],
                        ],
                    ],
                    [
                        'id' => 'balcony',
                        'name' => 'Balcony Level 2',
                        'elevation' => 1,
                        'stage' => [
                            'x' => 300,
                            'y' => 36,
                            'width' => 360,
                            'height' => 64,
                            'shape' => 'curved',
                            'label' => 'Stage View (Below)',
                            'rotation' => 0,
                        ],
                        'blocks' => [
                            [
                                'id' => 'balcony-center',
                                'name' => 'Upper Balcony',
                                'code' => 'B',
                                'tier' => 'balcony',
                                'color' => '#7C3AED',
                                'x' => 315,
                                'y' => 185,
                                'rows' => 3,
                                'cols' => 8,
                                'seatGap' => 38,
                                'rowGap' => 38,
                                'rotation' => 0,
                                'curve' => 20,
                                'rowStart' => 1,
                                'disabledSeats' => [],
                            ],
                        ],
                        'elements' => [
                            ['id' => 'el-av', 'type' => 'sound_booth', 'label' => 'AV & Lighting Booth', 'x' => 410, 'y' => 360, 'width' => 140, 'height' => 38, 'rotation' => 0],
                            ['id' => 'el-stairs-l', 'type' => 'stairs', 'label' => 'Stairs L', 'x' => 150, 'y' => 210, 'width' => 64, 'height' => 40, 'rotation' => 0],
                            ['id' => 'el-stairs-r', 'type' => 'stairs', 'label' => 'Stairs R', 'x' => 745, 'y' => 210, 'width' => 64, 'height' => 40, 'rotation' => 0],
                        ],
                    ],
                ],
            ];

            $amphi1 = Amphi::withoutTenantScope()->updateOrCreate(
                ['school_id' => $school1->id, 'name' => 'Grand Amphi Ibn Khaldoun'],
                [
                    'department_id' => $depts1['dawarat']->id,
                    'venue_type' => 'multi_level_theater',
                    'capacity' => 120,
                    'location' => 'Main Building Floor 1',
                    'nb_rows' => 10,
                    'nb_columns' => 12,
                    'layout_json' => $amphi1Layout,
                ]
            );

            foreach ([[1, 5], [6, 10]] as [$startRow, $endRow]) {
                $sec = Section::query()
                    ->where('amphi_id', $amphi1->id)
                    ->where('starting_row', $startRow)
                    ->where('ending_row', $endRow)
                    ->first() ?? new Section();
                $sec->forceFill([
                    'amphi_id' => $amphi1->id,
                    'starting_row' => $startRow,
                    'ending_row' => $endRow,
                    'starting_column' => 1,
                    'ending_column' => 12,
                ])->save();
            }

            $classroomLayout = [
                'version' => 1,
                'venueType' => 'classroom_2d',
                'canvasWidth' => 960,
                'canvasHeight' => 540,
                'levels' => [
                    [
                        'id' => 'room',
                        'name' => '2D Classroom Grid',
                        'elevation' => 0,
                        'stage' => [
                            'x' => 310,
                            'y' => 40,
                            'width' => 340,
                            'height' => 54,
                            'shape' => 'rect',
                            'label' => 'Whiteboard & Desk',
                            'rotation' => 0,
                        ],
                        'blocks' => [
                            [
                                'id' => 'class-main',
                                'name' => 'Classroom B2 Desks',
                                'code' => 'R',
                                'tier' => 'standard',
                                'color' => '#2563EB',
                                'x' => 335,
                                'y' => 155,
                                'rows' => 5,
                                'cols' => 6,
                                'seatGap' => 44,
                                'rowGap' => 42,
                                'rotation' => 0,
                                'curve' => 0,
                                'rowStart' => 1,
                                'disabledSeats' => [],
                            ],
                        ],
                        'elements' => [
                            ['id' => 'el-door', 'type' => 'entrance', 'label' => 'Door', 'x' => 140, 'y' => 70, 'width' => 68, 'height' => 28, 'rotation' => 0],
                        ],
                    ],
                ],
            ];

            $classroomB2 = Amphi::withoutTenantScope()->updateOrCreate(
                ['school_id' => $school1->id, 'name' => 'Classroom B2 (Standard 2D)'],
                [
                    'department_id' => $depts1['dawarat']->id,
                    'venue_type' => 'classroom_2d',
                    'capacity' => 30,
                    'location' => 'Building B · 2nd Floor',
                    'nb_rows' => 5,
                    'nb_columns' => 6,
                    'layout_json' => $classroomLayout,
                ]
            );
            $clsSec = Section::query()
                ->where('amphi_id', $classroomB2->id)
                ->where('starting_row', 0)
                ->where('ending_row', 4)
                ->first() ?? new Section();
            $clsSec->forceFill([
                'amphi_id' => $classroomB2->id,
                'starting_row' => 0,
                'ending_row' => 4,
                'starting_column' => 0,
                'ending_column' => 5,
            ])->save();

            $amphi2 = Amphi::withoutTenantScope()->updateOrCreate(
                ['school_id' => $school2->id, 'name' => 'Atlas Auditorium A'],
                [
                    'department_id' => $depts2['school']->id,
                    'capacity' => 80,
                    'location' => 'Atlas STEM Wing',
                    'nb_rows' => 8,
                    'nb_columns' => 10,
                ]
            );

            $sec2 = Section::query()
                ->where('amphi_id', $amphi2->id)
                ->where('starting_row', 1)
                ->where('ending_row', 8)
                ->first() ?? new Section();
            $sec2->forceFill([
                'amphi_id' => $amphi2->id,
                'starting_row' => 1,
                'ending_row' => 8,
                'starting_column' => 1,
                'ending_column' => 10,
            ])->save();

            // -----------------------------------------------------------------
            // Regular Groups (School / Academy / Profession) + Sessions + Attendance
            // -----------------------------------------------------------------
            $groupSpecs = [
                'math-bac-a' => ['name' => 'BAC Math Group A', 'annex' => 'school', 'type' => 'school', 'module' => 'Mathematics', 'capacity' => 25, 'percentage' => 70, 'price' => 3500, 'nb_session' => 4, 'teacher' => 'TCH-001', 'level' => 'hs3-sci', 'school' => $school1, 'dept' => $depts1['school'], 'room' => 'Room A1', 'day_offset' => 1, 'hour' => 10, 'students' => ['STD-001', 'STD-002', 'STD-003']],
                'phys-bac-a' => ['name' => 'BAC Physics Lab A', 'annex' => 'school', 'type' => 'school', 'module' => 'Physics', 'capacity' => 24, 'percentage' => 70, 'price' => 3500, 'nb_session' => 4, 'teacher' => 'TCH-001', 'level' => 'hs3-math', 'school' => $school1, 'dept' => $depts1['school'], 'room' => 'Lab 1', 'day_offset' => 2, 'hour' => 14, 'students' => ['STD-002', 'STD-003', 'STD-004']],
                'bem-prep' => ['name' => 'BEM Revision Track', 'annex' => 'school', 'type' => 'school', 'module' => 'Natural Sciences', 'capacity' => 20, 'percentage' => 60, 'price' => 2800, 'nb_session' => 4, 'teacher' => 'TCH-004', 'level' => 'ms4-gen', 'school' => $school1, 'dept' => $depts1['school'], 'room' => 'Room A2', 'day_offset' => 3, 'hour' => 9, 'students' => ['STD-004']],
                'ielts-b2' => ['name' => 'IELTS & CEFR B2 Cohort', 'annex' => 'academy', 'type' => 'academy', 'module' => 'IELTS English', 'capacity' => 16, 'percentage' => 65, 'price' => 6000, 'nb_session' => 8, 'teacher' => 'TCH-002', 'level' => 'cefr-b2', 'school' => $school1, 'dept' => $depts1['academy'], 'room' => 'Language Lab 1', 'day_offset' => 1, 'hour' => 16, 'students' => ['STD-005', 'STD-006', 'STD-001']],
                'web-pro' => ['name' => 'Full-Stack Web Cohort 12', 'annex' => 'profession', 'type' => 'profession', 'module' => 'Full-Stack Web', 'capacity' => 18, 'percentage' => 75, 'price' => 9500, 'nb_session' => 8, 'teacher' => 'TCH-003', 'level' => 'voc-web', 'school' => $school1, 'dept' => $depts1['profession'], 'room' => 'Room B1', 'day_offset' => 4, 'hour' => 18, 'students' => ['STD-007', 'STD-008']],
                'stem-algo' => ['name' => 'Olympiad Algorithms Squad', 'annex' => 'school', 'type' => 'school', 'module' => 'Algorithms', 'capacity' => 20, 'percentage' => 70, 'price' => 4500, 'nb_session' => 4, 'teacher' => 'TCH-005', 'level' => 'stem-hon', 'school' => $school2, 'dept' => $depts2['school'], 'room' => 'Room B2', 'day_offset' => 5, 'hour' => 11, 'students' => ['STD-009', 'STD-010']],
            ];

            $groups = [];
            foreach ($groupSpecs as $gKey => $spec) {
                $group = Group::withoutTenantScope()->updateOrCreate(
                    ['school_id' => $spec['school']->id, 'name' => $spec['name']],
                    [
                        'department_id' => $spec['dept']->id,
                        'annex' => $spec['annex'],
                        'type' => $spec['type'],
                        'module' => $spec['module'],
                        'capacity' => $spec['capacity'],
                        'percentage' => $spec['percentage'],
                        'price_per_month' => $spec['price'],
                        'nb_session' => $spec['nb_session'],
                        'current_month' => 1,
                        'current_nb_session' => 2,
                        'teacher_id' => $teachers[$spec['teacher']]['teacher']->id,
                        'level_id' => $levels[$spec['level']]->id,
                        'amphi_id' => null,
                    ]
                );
                $groups[$gKey] = $group;

                $startsAt = Carbon::now()->startOfWeek()->addDays($spec['day_offset'])->setTime($spec['hour'], 0);
                $endsAt = $startsAt->copy()->addHours(2);

                $session = ScheduleSession::query()
                    ->where('group_id', $group->id)
                    ->where('classroom', $spec['room'])
                    ->first() ?? new ScheduleSession();
                $session->forceFill([
                    'group_id' => $group->id,
                    'classroom' => $spec['room'],
                    'status' => 'normal',
                    'starts_at' => $startsAt,
                    'ends_at' => $endsAt,
                    'repeating' => 'weekly',
                    'type' => 'normal',
                ])->save();

                $presence = Presence::query()->updateOrCreate(
                    ['group_id' => $group->id, 'month' => 1, 'session_number' => 1],
                    [
                        'session_id' => $session->id,
                        'status' => 'completed',
                        'type' => 'normal',
                        'starts_at' => $startsAt->copy()->subWeek(),
                        'ends_at' => $endsAt->copy()->subWeek(),
                    ]
                );

                foreach ($spec['students'] as $idx => $sCode) {
                    $student = $students[$sCode]['student'];
                    DB::table('group_student')->updateOrInsert(
                        ['group_id' => $group->id, 'student_id' => $student->id],
                        [
                            'first_month' => 1,
                            'first_session' => 1,
                            'last_month' => 1,
                            'last_session' => 4,
                            'nb_paid_session' => $idx === 0 ? 4 : 2,
                            'nb_unpaid_session' => $idx === 0 ? 0 : 1,
                            'nb_session' => $spec['nb_session'],
                            'status' => 'active',
                            'debt' => $idx === 0 ? 0 : 1500,
                            'discount' => 0,
                        ]
                    );

                    DB::table('presence_student')->updateOrInsert(
                        ['presence_id' => $presence->id, 'student_id' => $student->id],
                        [
                            'status' => $idx === 2 ? 'absent' : 'present',
                            'type' => 'paid',
                            'notes' => $idx === 2 ? 'Excused medical absence' : 'Attended on time',
                        ]
                    );
                }
            }

            // -----------------------------------------------------------------
            // Dawarat (2) + Tickets (Paid + Waiting) + Dawarat Presences
            // -----------------------------------------------------------------
            $dawara1 = Group::withoutTenantScope()->updateOrCreate(
                ['school_id' => $school1->id, 'name' => 'BAC Mathematics Final Sprint'],
                [
                    'department_id' => $depts1['dawarat']->id,
                    'annex' => 'dawarat',
                    'type' => 'dawarat',
                    'module' => 'Calculus & Probabilities',
                    'capacity' => 120,
                    'percentage' => 65,
                    'price_per_month' => 2500,
                    'nb_session' => 2,
                    'current_month' => 1,
                    'current_nb_session' => 1,
                    'teacher_id' => $teachers['TCH-001']['teacher']->id,
                    'level_id' => $levels['hs3-math']->id,
                    'amphi_id' => $amphi1->id,
                ]
            );

            $dawara2 = Group::withoutTenantScope()->updateOrCreate(
                ['school_id' => $school1->id, 'name' => 'Experimental Sciences Intensive Bootcamp'],
                [
                    'department_id' => $depts1['dawarat']->id,
                    'annex' => 'dawarat',
                    'type' => 'dawarat',
                    'module' => 'Molecular Biology',
                    'capacity' => 120,
                    'percentage' => 60,
                    'price_per_month' => 2200,
                    'nb_session' => 2,
                    'current_month' => 1,
                    'current_nb_session' => 1,
                    'teacher_id' => $teachers['TCH-004']['teacher']->id,
                    'level_id' => $levels['hs3-sci']->id,
                    'amphi_id' => $amphi1->id,
                ]
            );

            foreach ([$dawara1, $dawara2] as $dIdx => $dawara) {
                $dSession = ScheduleSession::query()
                    ->where('group_id', $dawara->id)
                    ->where('classroom', 'Room A1')
                    ->first() ?? new ScheduleSession();
                $dSession->forceFill([
                    'group_id' => $dawara->id,
                    'classroom' => 'Room A1',
                    'status' => 'normal',
                    'starts_at' => Carbon::now()->addDays(3 + $dIdx)->setTime(9, 0),
                    'ends_at' => Carbon::now()->addDays(3 + $dIdx)->setTime(13, 0),
                    'repeating' => 'once',
                    'type' => 'dawarat',
                ])->save();
            }

            $ticketSeeds = [
                ['dawara' => $dawara1, 'student' => 'STD-001', 'title' => 'BAC Math Sprint Seat A-1', 'row' => 1, 'seat' => 1, 'seat_key' => 'ground:vip-orchestra:1:1', 'seat_label' => 'Ground Orchestra · VIP Orchestra · Row 1 · Seat 1', 'level_name' => 'Ground Orchestra', 'section_name' => 'VIP Orchestra', 'price' => 2500, 'status' => 'paid', 'location' => 'Main Amphitheater'],
                ['dawara' => $dawara1, 'student' => 'STD-002', 'title' => 'BAC Math Sprint Seat A-2', 'row' => 1, 'seat' => 2, 'seat_key' => 'ground:vip-orchestra:1:2', 'seat_label' => 'Ground Orchestra · VIP Orchestra · Row 1 · Seat 2', 'level_name' => 'Ground Orchestra', 'section_name' => 'VIP Orchestra', 'price' => 2500, 'status' => 'paid', 'location' => 'Main Amphitheater'],
                ['dawara' => $dawara1, 'student' => 'STD-003', 'title' => 'BAC Math Sprint Waitlist #1', 'row' => null, 'seat' => null, 'seat_key' => null, 'seat_label' => null, 'level_name' => null, 'section_name' => null, 'price' => 2500, 'status' => 'waiting', 'location' => 'Main Amphitheater'],
                ['dawara' => $dawara2, 'student' => 'STD-001', 'title' => 'Sciences Bootcamp Seat B-1', 'row' => 2, 'seat' => 1, 'seat_key' => 'ground:center-orchestra:2:1', 'seat_label' => 'Ground Orchestra · Center Floor · Row 2 · Seat 1', 'level_name' => 'Ground Orchestra', 'section_name' => 'Center Floor', 'price' => 2200, 'status' => 'paid', 'location' => 'Main Amphitheater'],
                ['dawara' => $dawara2, 'student' => 'STD-004', 'title' => 'Sciences Bootcamp Waitlist #1', 'row' => null, 'seat' => null, 'seat_key' => null, 'seat_label' => null, 'level_name' => null, 'section_name' => null, 'price' => 2200, 'status' => 'waiting', 'location' => 'Main Amphitheater'],
            ];

            foreach ($ticketSeeds as $t) {
                $st = $students[$t['student']]['student'];
                $ticket = Ticket::withoutTenantScope()->where('dawarat_id', $t['dawara']->id)->where('student_id', $st->id)->first() ?? new Ticket();
                $ticket->forceFill([
                    'school_id' => $school1->id,
                    'dawarat_id' => $t['dawara']->id,
                    'student_id' => $st->id,
                    'title' => $t['title'],
                    'row' => $t['row'],
                    'seat' => $t['seat'],
                    'seat_key' => $t['seat_key'],
                    'seat_label' => $t['seat_label'],
                    'level_name' => $t['level_name'],
                    'section_name' => $t['section_name'],
                    'price' => $t['price'],
                    'discount' => 0,
                    'status' => $t['status'],
                    'location' => $t['location'],
                    'date' => Carbon::now()->addDays(3),
                ])->save();

                if ($t['status'] === 'paid') {
                    $dpExists = DB::table('dawarat_presences')
                        ->where('dawarat_id', $t['dawara']->id)
                        ->where('student_id', $st->id)
                        ->exists();

                    if (! $dpExists) {
                        DB::table('dawarat_presences')->insert([
                            'id' => (string) Str::uuid(),
                            'dawarat_id' => $t['dawara']->id,
                            'student_id' => $st->id,
                            'status' => 'present',
                            'created_at' => now(),
                            'updated_at' => now(),
                        ]);
                    }
                }
            }

            // -----------------------------------------------------------------
            // Exams, Questions, Choices, Answers + MarkSheets & Marks
            // -----------------------------------------------------------------
            $exam1 = Exam::withoutTenantScope()
                ->where('school_id', $school1->id)
                ->where('title', 'BAC Mathematics Diagnostic Assessment')
                ->first() ?? new Exam();
            $exam1->forceFill([
                'school_id' => $school1->id,
                'title' => 'BAC Mathematics Diagnostic Assessment',
                'department_id' => $depts1['school']->id,
                'teacher_id' => $teachers['TCH-001']['teacher']->id,
                'nb_question' => 2,
                'date' => Carbon::now()->subDays(4),
                'duration' => 60,
                'status' => 'published',
            ])->save();

            $q1 = Question::query()->where('exam_id', $exam1->id)->where('content', 'What is the derivative of f(x) = 3x^2 + 2x?')->first() ?? new Question();
            $q1->forceFill([
                'exam_id' => $exam1->id,
                'content' => 'What is the derivative of f(x) = 3x^2 + 2x?',
                'answer' => '6x + 2',
                'nb_choice' => 3,
            ])->save();

            foreach (['6x + 2', '3x + 2', '6x^2'] as $choiceText) {
                $ch = Choice::query()->where('question_id', $q1->id)->where('content', $choiceText)->first() ?? new Choice();
                $ch->forceFill(['question_id' => $q1->id, 'content' => $choiceText])->save();
            }

            $q2 = Question::query()->where('exam_id', $exam1->id)->where('content', 'If P(A) = 0.4 and P(B) = 0.5 for independent events, what is P(A and B)?')->first() ?? new Question();
            $q2->forceFill([
                'exam_id' => $exam1->id,
                'content' => 'If P(A) = 0.4 and P(B) = 0.5 for independent events, what is P(A and B)?',
                'answer' => '0.20',
                'nb_choice' => 3,
            ])->save();

            foreach (['0.20', '0.90', '0.10'] as $choiceText) {
                $ch = Choice::query()->where('question_id', $q2->id)->where('content', $choiceText)->first() ?? new Choice();
                $ch->forceFill(['question_id' => $q2->id, 'content' => $choiceText])->save();
            }

            foreach (['STD-001', 'STD-002', 'STD-003'] as $idx => $sCode) {
                $st = $students[$sCode]['student'];
                foreach ([$q1->id => '6x + 2', $q2->id => ($idx === 2 ? '0.90' : '0.20')] as $qId => $ansText) {
                    $question = $qId === $q1->id ? $q1 : $q2;
                    $ans = Answer::query()->where('exam_id', $exam1->id)->where('student_id', $st->id)->where('question_id', $question->id)->first() ?? new Answer();
                    $ans->forceFill([
                        'exam_id' => $exam1->id,
                        'student_id' => $st->id,
                        'question_id' => $question->id,
                        'answer' => $ansText,
                        'score' => $ansText === $question->answer ? 1 : 0,
                    ])->save();
                }

                MarkSheet::query()->updateOrCreate(
                    ['student_id' => $st->id, 'level_id' => $levels['hs3-sci']->id, 'year' => 2026, 'season' => 'Semester 1'],
                    ['mark' => 17.25 - ($idx * 1.1), 'notes' => 'Strong analytical reasoning across term evaluations.']
                );

                foreach ([['Mathematics', 7, 17.5 - $idx], ['Physics', 6, 16.5 - $idx]] as [$mod, $coeff, $score]) {
                    $mark = Mark::query()->where('student_id', $st->id)->where('level_id', $levels['hs3-sci']->id)->where('module', $mod)->first() ?? new Mark();
                    $mark->forceFill([
                        'student_id' => $st->id,
                        'level_id' => $levels['hs3-sci']->id,
                        'module' => $mod,
                        'coefficient' => $coeff,
                        'mark' => $score,
                        'notes' => 'Term 1 official grade',
                    ])->save();
                }
            }

            // -----------------------------------------------------------------
            // Library Products (6), Clients (3), Orders (4), Order Items
            // -----------------------------------------------------------------
            $productSpecs = [
                ['name' => 'BAC Mathematics Workbook 2026', 'purchase_price' => 650, 'price' => 1100, 'qte' => 45, 'level' => 'High School', 'tags' => 'math,bac,workbook', 'desc' => 'Solved problems and mock exams for Year 3 High School.', 'school' => $school1, 'dept' => $depts1['library']],
                ['name' => 'Experimental Physics Lab Manual', 'purchase_price' => 700, 'price' => 1250, 'qte' => 32, 'level' => 'High School', 'tags' => 'physics,lab', 'desc' => 'Structured mechanics, circuits, and optics guides.', 'school' => $school1, 'dept' => $depts1['library']],
                ['name' => 'IELTS Academic Band 8 Kit', 'purchase_price' => 1200, 'price' => 2100, 'qte' => 28, 'level' => 'Language Academy', 'tags' => 'english,ielts,cefr', 'desc' => 'Speaking, listening, and academic writing strategies.', 'school' => $school1, 'dept' => $depts1['library']],
                ['name' => 'Modern Web Architecture Handbook', 'purchase_price' => 1400, 'price' => 2400, 'qte' => 19, 'level' => 'Vocational Track', 'tags' => 'web,laravel,react', 'desc' => 'Practical companion guide for Full-Stack Cohort.', 'school' => $school1, 'dept' => $depts1['library']],
                ['name' => 'Scientific Graphing Calculator Pack', 'purchase_price' => 2200, 'price' => 3600, 'qte' => 15, 'level' => 'All Levels', 'tags' => 'hardware,calculator', 'desc' => 'Exam-approved scientific calculator with protective case.', 'school' => $school1, 'dept' => $depts1['library']],
                ['name' => 'Competitive Algorithms Compendium', 'purchase_price' => 1100, 'price' => 1950, 'qte' => 25, 'level' => 'STEM Olympiad', 'tags' => 'algorithms,stem', 'desc' => 'Graph theory, dynamic programming, and olympiad sets.', 'school' => $school2, 'dept' => $depts2['library']],
            ];

            $products = [];
            foreach ($productSpecs as $idx => $pSpec) {
                $products[$idx] = Product::withoutTenantScope()->updateOrCreate(
                    ['school_id' => $pSpec['school']->id, 'name' => $pSpec['name']],
                    [
                        'department_id' => $pSpec['dept']->id,
                        'purchase_price' => $pSpec['purchase_price'],
                        'price' => $pSpec['price'],
                        'qte' => $pSpec['qte'],
                        'level' => $pSpec['level'],
                        'tags' => $pSpec['tags'],
                        'description' => $pSpec['desc'],
                        'purchase_date' => Carbon::now()->subDays(12 - $idx),
                    ]
                );
            }

            $clients = [];
            foreach (['STD-001', 'STD-003', 'STD-005'] as $idx => $sCode) {
                $u = $students[$sCode]['user'];
                $client = Client::query()->where('user_id', $u->id)->first() ?? new Client();
                $client->forceFill(['user_id' => $u->id])->save();
                $clients[$idx] = ['client' => $client, 'user' => $u];
            }

            // -----------------------------------------------------------------
            // Financials: Fees, Checkouts, Receipts + Services, Orders, Transactions, Expenses
            // -----------------------------------------------------------------
            foreach (['STD-001', 'STD-002', 'STD-003', 'STD-004', 'STD-005', 'STD-006'] as $idx => $sCode) {
                $st = $students[$sCode]['student'];
                $u = $students[$sCode]['user'];
                $fee = FeeInscription::withoutTenantScope()->where('student_id', $st->id)->first() ?? new FeeInscription();
                $fee->forceFill([
                    'school_id' => $school1->id,
                    'student_id' => $st->id,
                    'user_id' => $u->id,
                    'total' => 1000,
                    'date' => Carbon::now()->subDays(20 - $idx),
                    'pay_date' => $idx < 5 ? Carbon::now()->subDays(19 - $idx) : null,
                    'paid' => $idx < 5,
                ])->save();
            }

            $checkoutPairs = [
                [$students['STD-001']['student'], $groups['math-bac-a'], 'paid', 3500, 3500],
                [$students['STD-002']['student'], $groups['math-bac-a'], 'paid', 3500, 3500],
                [$students['STD-003']['student'], $groups['phys-bac-a'], 'pending', 3500, 0],
                [$students['STD-005']['student'], $groups['ielts-b2'], 'paid', 6000, 5500],
                [$students['STD-007']['student'], $groups['web-pro'], 'paid', 9500, 9500],
                [$students['STD-009']['student'], $groups['stem-algo'], 'paid', 4500, 4500],
            ];

            foreach ($checkoutPairs as $cIdx => [$st, $grp, $status, $price, $paid]) {
                $chk = Checkout::withoutTenantScope()->where('student_id', $st->id)->where('group_id', $grp->id)->where('month', 1)->first() ?? new Checkout();
                $chk->forceFill([
                    'school_id' => $grp->school_id,
                    'student_id' => $st->id,
                    'group_id' => $grp->id,
                    'month' => 1,
                    'nb_session' => $grp->nb_session,
                    'status' => $status,
                    'price' => $price,
                    'discount' => $price - $paid > 0 && $paid > 0 ? $price - $paid : 0,
                    'paid_price' => $paid,
                    'pay_date' => $paid > 0 ? Carbon::now()->subDays(8 - $cIdx) : null,
                    'teacher_percentage' => $grp->percentage,
                    'notes' => "Seeded monthly enrollment checkout #{$cIdx}",
                ])->save();
            }

            $receiptSpecs = [
                ['user' => $students['STD-001']['user'], 'type' => 'tuition', 'total' => 4500, 'service' => 'BAC Math Group A + Registration Fee', 'qty' => 1, 'price' => 4500, 'school' => $school1],
                ['user' => $students['STD-005']['user'], 'type' => 'library', 'total' => 3200, 'service' => 'IELTS Academic Band 8 Kit + BAC Workbook', 'qty' => 1, 'price' => 3200, 'school' => $school1],
                ['user' => $students['STD-007']['user'], 'type' => 'tuition', 'total' => 9500, 'service' => 'Full-Stack Web Cohort 12 Tuition', 'qty' => 1, 'price' => 9500, 'school' => $school1],
                ['user' => $students['STD-009']['user'], 'type' => 'tuition', 'total' => 4500, 'service' => 'Olympiad Algorithms Squad', 'qty' => 1, 'price' => 4500, 'school' => $school2],
            ];

            $receipts = [];
            foreach ($receiptSpecs as $rIdx => $rSpec) {
                $existingSvc = ReceiptService::query()->where('text', $rSpec['service'])->first();
                if ($existingSvc && $existingSvc->receipt) {
                    $receipts[$rIdx] = $existingSvc->receipt;
                    continue;
                }

                $receipt = new Receipt();
                $receipt->forceFill([
                    'school_id' => $rSpec['school']->id,
                    'user_id' => $rSpec['user']->id,
                    'employee_id' => $emp1->id,
                    'type' => $rSpec['type'],
                    'total' => $rSpec['total'],
                ])->save();

                $svc = new ReceiptService();
                $svc->forceFill([
                    'receipt_id' => $receipt->id,
                    'text' => $rSpec['service'],
                    'qte' => $rSpec['qty'],
                    'price' => $rSpec['price'],
                    'discount' => 0,
                    'notes' => 'Official institutional receipt',
                ])->save();

                $receipts[$rIdx] = $receipt;
            }

            $orderSeeds = [
                ['client' => $clients[0], 'product' => $products[0], 'qte' => 2, 'status' => 'completed', 'receipt' => $receipts[1], 'school' => $school1],
                ['client' => $clients[1], 'product' => $products[1], 'qte' => 1, 'status' => 'completed', 'receipt' => $receipts[0], 'school' => $school1],
                ['client' => $clients[2], 'product' => $products[2], 'qte' => 1, 'status' => 'confirmed', 'receipt' => $receipts[1], 'school' => $school1],
                ['client' => $clients[0], 'product' => $products[4], 'qte' => 1, 'status' => 'pending', 'receipt' => null, 'school' => $school1],
            ];

            foreach ($orderSeeds as $oSpec) {
                $existingOrder = Order::withoutTenantScope()
                    ->where('client_id', $oSpec['client']['client']->id)
                    ->where('status', $oSpec['status'])
                    ->where('total', $oSpec['product']->price * $oSpec['qte'])
                    ->first();

                if ($existingOrder) {
                    continue;
                }

                $order = new Order();
                $order->forceFill([
                    'school_id' => $oSpec['school']->id,
                    'client_id' => $oSpec['client']['client']->id,
                    'user_id' => $oSpec['client']['user']->id,
                    'receipt_id' => $oSpec['receipt']?->id,
                    'status' => $oSpec['status'],
                    'total' => $oSpec['product']->price * $oSpec['qte'],
                ])->save();

                DB::table('order_product')->updateOrInsert(
                    ['order_id' => $order->id, 'product_id' => $oSpec['product']->id],
                    [
                        'qte' => $oSpec['qte'],
                        'price' => $oSpec['product']->price,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]
                );
            }

            $transactionSeeds = [
                [$students['STD-001']['user']->id, 6500],
                [$students['STD-005']['user']->id, 5500],
                [$teachers['TCH-001']['user']->id, 45000],
                [$teachers['TCH-003']['user']->id, 52000],
            ];
            foreach ($transactionSeeds as [$uid, $amount]) {
                $tx = Transaction::query()
                    ->where('user_id', $uid)
                    ->where('amount', $amount)
                    ->first() ?? new Transaction();
                $tx->forceFill([
                    'user_id' => $uid,
                    'amount' => $amount,
                ])->save();
            }

            $expenseSeeds = [
                [$school1, 'utilities', 18500, 'Campus internet fiber & amphitheater electricity'],
                [$school1, 'supplies', 12400, 'Whiteboard markers, lab reagents, and exam booklets'],
                [$school1, 'maintenance', 9800, 'Audio-visual projector calibration in Amphi Ibn Khaldoun'],
                [$school2, 'equipment', 22000, 'Robotics microcontrollers & STEM kit replenishment'],
            ];
            foreach ($expenseSeeds as $eIdx => [$sch, $type, $total, $desc]) {
                $exp = Expense::withoutTenantScope()->where('school_id', $sch->id)->where('description', $desc)->first() ?? new Expense();
                $exp->forceFill([
                    'school_id' => $sch->id,
                    'user_id' => $emp1->id,
                    'type' => $type,
                    'total' => $total,
                    'description' => $desc,
                    'date' => Carbon::now()->subDays(10 - $eIdx),
                ])->save();
            }

            // -----------------------------------------------------------------
            // News Posts (4), Contact Inquiries (3), Notifications (3 without broadcast)
            // -----------------------------------------------------------------
            $postSeeds = [
                [$school1, $depts1['school'], '2026 BAC & BEM Spring Revision Registration Open', 'Intensive mathematics, physics, and natural sciences cohorts now open across all morning and weekend schedules.'],
                [$school1, $depts1['academy'], 'Free CEFR Language Placement Testing Every Saturday', 'Book a 20-minute diagnostic assessment for English, French, or German small-group tracks.'],
                [$school1, $depts1['library'], '2026 Workbook & IELTS Study Kits Back in Stock', 'All updated BAC workbooks and IELTS Academic guides are ready at the campus bookstore.'],
                [$school2, $depts2['school'], 'Atlas STEM Robotics & Algorithms Tryouts', 'Student engineering squads begin spring preparation for national problem-solving challenges.'],
            ];
            foreach ($postSeeds as [$sch, $dept, $title, $content]) {
                $post = Post::withoutTenantScope()->where('school_id', $sch->id)->where('title', $title)->first() ?? new Post();
                $post->forceFill([
                    'school_id' => $sch->id,
                    'department_id' => $dept->id,
                    'user_id' => $superadmin->id,
                    'title' => $title,
                    'content' => $content,
                ])->save();
            }

            $contactSeeds = [
                [$school1, 'meriem.guardian@example.com', '+213555112233', 'Hello, I would like weekend schedule details for BAC Mathematics Group A.'],
                [$school1, 'sofiane.dev@example.com', '+213555445566', 'When does the next Full-Stack Web Engineering cohort start admissions?'],
                [$school2, 'adel.stem@example.com', '+213555778899', 'Is the Olympiad Algorithms Squad open to Year 2 honors students?'],
            ];
            foreach ($contactSeeds as [$sch, $email, $phone, $msg]) {
                $contact = Contact::withoutTenantScope()->where('school_id', $sch->id)->where('email', $email)->first() ?? new Contact();
                $contact->forceFill([
                    'school_id' => $sch->id,
                    'email' => $email,
                    'phone_number' => $phone,
                    'message' => $msg,
                ])->save();
            }

            $notificationSeeds = [
                ['user_id' => $superadmin->id, 'type' => 'system', 'title' => 'Demo Environment Ready', 'content' => 'Multi-tenant schools, academic cohorts, library inventory, and financials are populated.'],
                ['user_id' => $superadmin->id, 'type' => 'financial', 'title' => 'Dawarat Seat Confirmations', 'content' => '3 paid amphitheater tickets and 2 waiting list requests recorded for spring revision.'],
                ['user_id' => $emp1->id, 'type' => 'library', 'title' => 'Library Inventory Restocked', 'content' => 'Updated 2026 BAC Workbooks and IELTS study kits added to catalog.'],
            ];
            foreach ($notificationSeeds as $n) {
                Notification::query()->firstOrCreate(
                    ['user_id' => $n['user_id'], 'title' => $n['title']],
                    [
                        'type' => $n['type'],
                        'content' => $n['content'],
                        'displayed' => false,
                    ]
                );
            }

            // -----------------------------------------------------------------
            // E-Learn Portal Sample (Course + Steps, Whiteboard + Shapes, Meeting)
            // -----------------------------------------------------------------
            $course = ELearnCourse::withoutTenantScope()->firstOrCreate(
                ['school_id' => $school1->id, 'slug' => 'smart-stem-algorithms-mastery'],
                [
                    'department_id' => $depts1['school']->id,
                    'created_by_user_id' => $superadmin->id,
                    'title' => 'Smart STEM & Algorithms Mastery',
                    'target_audience' => 'High school STEM students & Olympiad candidates building algorithmic intuition.',
                    'description' => 'Step-by-step interactive curriculum combining reading guides, slide decks, live collaborative whiteboards, and video walkthroughs.',
                    'price' => 4500,
                    'discount_price' => 3500,
                    'delivery_mode' => 'hybrid',
                    'status' => 'published',
                    'has_certificate' => true,
                    'published_at' => now(),
                ]
            );
            $course->levels()->syncWithoutDetaching([$levels['hs3-math']->id, $levels['hs3-sci']->id]);
            ELearnCourseTeacher::firstOrCreate(
                ['course_id' => $course->id, 'teacher_id' => $teachers['TCH-001']['teacher']->id],
                ['cut_type' => 'percentage', 'cut_value' => 30, 'is_primary' => true]
            );
            $sec1 = ELearnCourseSection::firstOrCreate(
                ['course_id' => $course->id, 'title' => 'Module 1: Algorithmic Foundations'],
                ['sort_order' => 0]
            );
            ELearnCourseLesson::firstOrCreate(
                ['course_id' => $course->id, 'title' => '1. Complexity & Big-O Reading Guide'],
                [
                    'section_id' => $sec1->id,
                    'content_type' => 'markdown',
                    'content_md' => "# Complexity & Big-O Notation\n\nUnderstanding time and space complexity lets us compare algorithms independently of hardware.\n\n| Pattern | Time | Example |\n| --- | --- | --- |\n| Hash Lookup | `O(1)` | Direct array index |\n| Binary Search | `O(log n)` | Sorted array split |\n| Merge Sort | `O(n log n)` | Divide & conquer |\n\n> Tip: Focus on dominant terms as **n** grows large.",
                    'duration_seconds' => 300,
                    'is_preview' => true,
                    'sort_order' => 0,
                ]
            );
            ELearnCourseLesson::firstOrCreate(
                ['course_id' => $course->id, 'title' => '2. Graph Traversal Visual Slides'],
                [
                    'section_id' => $sec1->id,
                    'content_type' => 'slides',
                    'slides_json' => [
                        ['index' => 1, 'type' => 'slide', 'title' => 'Breadth-First vs Depth-First Search', 'bullets' => ['BFS uses a Queue (FIFO) and finds shortest unweighted paths', 'DFS uses Recursion / Stack and explores deep branches first'], 'notes' => 'Draw a 5-node tree on the live whiteboard during this slide.', 'images' => []],
                        ['index' => 2, 'type' => 'slide', 'title' => 'Complexity Summary', 'bullets' => ['Time Complexity: O(V + E)', 'Space Complexity: O(V) for visited set'], 'notes' => '', 'images' => []],
                    ],
                    'duration_seconds' => 480,
                    'is_preview' => false,
                    'sort_order' => 1,
                ]
            );

            $wb = ELearnWhiteboard::withoutTenantScope()->firstOrCreate(
                ['school_id' => $school1->id, 'title' => 'Interactive Math & STEM Canvas'],
                [
                    'department_id' => $depts1['school']->id,
                    'host_user_id' => $superadmin->id,
                    'description' => 'Open school whiteboard for live classroom diagrams and peer problem solving.',
                    'access_mode' => 'independent_open',
                    'delivery_mode' => 'in_class',
                    'join_code' => 'WBNIRO01',
                    'max_participants' => 40,
                    'is_locked' => false,
                    'status' => 'active',
                    'version' => 1,
                ]
            );
            if ($wb->elements()->count() === 0) {
                ELearnWhiteboardElement::create([
                    'whiteboard_id' => $wb->id,
                    'created_by_user_id' => $superadmin->id,
                    'type' => 'sticky',
                    'x' => 140,
                    'y' => 120,
                    'width' => 220,
                    'height' => 140,
                    'z_index' => 1,
                    'version' => 1,
                    'props_json' => ['fill' => '#fef08a', 'stroke' => '#ca8a04', 'text' => 'Welcome to Niro E-Learn Whiteboard!\nSketch formulas, stickies, or arrows live.', 'fontSize' => 15],
                ]);
            }

            ELearnMeeting::withoutTenantScope()->firstOrCreate(
                ['school_id' => $school1->id, 'title' => 'STEM Weekly Office Hours & Live Class'],
                [
                    'department_id' => $depts1['school']->id,
                    'host_user_id' => $superadmin->id,
                    'whiteboard_id' => $wb->id,
                    'description' => 'WebRTC classroom with shared interactive whiteboard.',
                    'access_mode' => 'independent_open',
                    'delivery_mode' => 'online',
                    'room_mode' => 'interactive',
                    'join_code' => 'MTNIRO01',
                    'max_participants' => 25,
                    'status' => 'scheduled',
                ]
            );
        });
    }

    /**
     * @return array{0: School, 1: array<string, Department>}
     */
    private function seedSchoolOne(User $owner): array
    {
        $school = School::query()->withTrashed()->updateOrCreate(
            ['slug' => 'niro-complex'],
            [
                'name' => 'Niro Flagship Complex',
                'tagline' => 'Unified School, Language Academy, Career Institute, Dawarat & Library',
                'description' => 'Multi-department campus integrating academic tutoring, CEFR language immersion, vocational certifications, amphitheater dawarat, and a curated bookstore.',
                'primary_color' => '#1d4ed8',
                'secondary_color' => '#f59e0b',
                'plan' => 'enterprise',
                'status' => 'active',
                'owner_id' => $owner->id,
                'max_departments' => 25,
                'max_students' => 10000,
                'settings' => [
                    'currency' => 'DZD',
                    'timezone' => 'Africa/Algiers',
                    'support_email' => 'admissions@niro.kodotiq.com',
                    'support_phone' => '+213 550 000 001',
                    'elearn_enabled' => true,
                ],
            ]
        );
        if ($school->trashed()) {
            $school->restore();
        }

        $this->attachSchoolMember($school->id, $owner->id, 'owner', true);

        $homePreset = StarterLandingTemplates::findPreset('school-complex');
        if ($homePreset !== null) {
            LandingPage::query()->updateOrCreate(
                ['school_id' => $school->id, 'department_id' => null, 'slug' => 'home'],
                [
                    'title' => 'Niro Flagship Complex Home',
                    'is_home' => true,
                    'status' => 'published',
                    'published_at' => now(),
                    'draft_schema' => $homePreset['schema'],
                    'published_schema' => $homePreset['schema'],
                    'global_styles' => $homePreset['global_styles'],
                    'seo' => [
                        'metaTitle' => 'Niro Flagship Complex | Multi-Department Education Platform',
                        'metaDescription' => $school->description,
                    ],
                    'created_by' => $owner->id,
                    'updated_by' => $owner->id,
                ]
            );
        }

        $depts = [];
        foreach (StarterLandingTemplates::defaultDepartments() as $deptSpec) {
            $dept = Department::query()->updateOrCreate(
                ['school_id' => $school->id, 'slug' => $deptSpec['slug']],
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
            $depts[$deptSpec['slug']] = $dept;

            $preset = StarterLandingTemplates::findPreset($deptSpec['preset_key']);
            if ($preset !== null) {
                LandingPage::query()->updateOrCreate(
                    ['school_id' => $school->id, 'department_id' => $dept->id, 'slug' => $dept->slug],
                    [
                        'title' => $dept->name,
                        'is_home' => false,
                        'status' => 'published',
                        'published_at' => now(),
                        'draft_schema' => $preset['schema'],
                        'published_schema' => $preset['schema'],
                        'global_styles' => $preset['global_styles'],
                        'seo' => [
                            'metaTitle' => "{$dept->name} | {$school->name}",
                            'metaDescription' => $dept->description,
                        ],
                        'created_by' => $owner->id,
                        'updated_by' => $owner->id,
                    ]
                );
            }
        }

        SchoolAiAgent::query()->updateOrCreate(
            ['school_id' => $school->id],
            [
                'enabled' => true,
                'name' => 'Niro Campus Concierge',
                'persona' => 'Helpful academic advisor for Niro Flagship Complex.',
                'welcome_message' => 'Welcome to Niro Flagship Complex! Ask about our cohorts, language tracks, dawarat amphitheaters, or library catalog.',
                'model' => (string) config('services.gemini.model', 'gemini-3.5-flash-lite'),
                'router_model' => (string) config('services.gemini.router_model', 'gemini-3.5-flash-lite'),
                'allowed_domains' => SchoolAiAgent::DEFAULT_DOMAINS,
                'custom_faq' => [
                    ['question' => 'Where is Niro Flagship Complex located?', 'answer' => 'Main Campus, Hydra, Algiers, open Saturday through Thursday 08:00-20:00.'],
                    ['question' => 'How much is the annual registration fee?', 'answer' => 'Annual student inscription fee is 1,000 DZD across regular tracks.'],
                    ['question' => 'Do you offer CEFR placement tests?', 'answer' => 'Yes, free Language Academy placement tests run every Saturday morning.'],
                ],
                'monthly_token_budget' => 500000,
                'daily_token_budget' => 50000,
                'per_user_daily_token_limit' => 5000,
                'per_user_daily_request_limit' => 30,
                'temperature' => 0.3,
                'max_output_tokens' => 450,
                'strict_grounding' => true,
                'widget_color' => '#1d4ed8',
                'widget_position' => 'bottom-right',
            ]
        );

        return [$school, $depts];
    }

    /**
     * @return array{0: School, 1: array<string, Department>}
     */
    private function seedSchoolTwo(User $owner): array
    {
        $school = School::query()->withTrashed()->updateOrCreate(
            ['slug' => 'atlas-stem'],
            [
                'name' => 'Atlas STEM Academy',
                'tagline' => 'Competitive Robotics, Olympiad Mathematics & Applied Engineering',
                'description' => 'Specialized STEM campus focused on Olympiad algorithms, robotics engineering, and technical English.',
                'primary_color' => '#0f766e',
                'secondary_color' => '#f97316',
                'plan' => 'pro',
                'status' => 'active',
                'owner_id' => $owner->id,
                'max_departments' => 10,
                'max_students' => 2500,
                'settings' => [
                    'currency' => 'DZD',
                    'timezone' => 'Africa/Algiers',
                    'support_email' => 'contact@atlas-stem.kodotiq.com',
                ],
            ]
        );
        if ($school->trashed()) {
            $school->restore();
        }

        $this->attachSchoolMember($school->id, $owner->id, 'admin', false);

        $homePreset = StarterLandingTemplates::findPreset('school-complex');
        if ($homePreset !== null) {
            $atlasSchema = $homePreset['schema'];
            array_walk_recursive($atlasSchema, function (&$val, $key): void {
                if ($key === 'label' && $val === 'Specialized Departments') {
                    // matched sibling 'value' handled below
                }
            });
            if (isset($atlasSchema[1]['columns'][1]['widgets'][0]['settings']['value'])) {
                $atlasSchema[1]['columns'][1]['widgets'][0]['settings']['value'] = 3;
            }
            LandingPage::query()->updateOrCreate(
                ['school_id' => $school->id, 'department_id' => null, 'slug' => 'home'],
                [
                    'title' => 'Atlas STEM Academy Home',
                    'is_home' => true,
                    'status' => 'published',
                    'published_at' => now(),
                    'draft_schema' => $atlasSchema,
                    'published_schema' => $atlasSchema,
                    'global_styles' => array_merge($homePreset['global_styles'], [
                        'primaryColor' => '#0f766e',
                        'secondaryColor' => '#f97316',
                    ]),
                    'seo' => [
                        'metaTitle' => 'Atlas STEM Academy',
                        'metaDescription' => $school->description,
                    ],
                    'created_by' => $owner->id,
                    'updated_by' => $owner->id,
                ]
            );
        }

        $wantedSlugs = ['school', 'academy', 'library'];
        $depts = [];
        foreach (StarterLandingTemplates::defaultDepartments() as $deptSpec) {
            if (! in_array($deptSpec['slug'], $wantedSlugs, true)) {
                continue;
            }
            $dept = Department::query()->updateOrCreate(
                ['school_id' => $school->id, 'slug' => $deptSpec['slug']],
                [
                    'name' => 'Atlas ' . $deptSpec['name'],
                    'type' => $deptSpec['type'],
                    'description' => $deptSpec['description'],
                    'icon' => $deptSpec['icon'],
                    'accent_color' => '#0f766e',
                    'annex_key' => $deptSpec['annex_key'],
                    'is_active' => true,
                    'sort_order' => $deptSpec['sort_order'],
                ]
            );
            $depts[$deptSpec['slug']] = $dept;

            $preset = StarterLandingTemplates::findPreset($deptSpec['preset_key']);
            if ($preset !== null) {
                LandingPage::query()->updateOrCreate(
                    ['school_id' => $school->id, 'department_id' => $dept->id, 'slug' => $dept->slug],
                    [
                        'title' => $dept->name,
                        'is_home' => false,
                        'status' => 'published',
                        'published_at' => now(),
                        'draft_schema' => $preset['schema'],
                        'published_schema' => $preset['schema'],
                        'global_styles' => array_merge($preset['global_styles'], [
                            'primaryColor' => '#0f766e',
                            'secondaryColor' => '#f97316',
                        ]),
                        'seo' => [
                            'metaTitle' => "{$dept->name} | {$school->name}",
                            'metaDescription' => $dept->description,
                        ],
                        'created_by' => $owner->id,
                        'updated_by' => $owner->id,
                    ]
                );
            }
        }

        SchoolAiAgent::query()->updateOrCreate(
            ['school_id' => $school->id],
            [
                'enabled' => true,
                'name' => 'Atlas STEM Advisor',
                'persona' => 'Technical admissions assistant for Atlas STEM Academy.',
                'welcome_message' => 'Hello from Atlas STEM Academy! Ask about Olympiad algorithms, robotics tracks, or study books.',
                'model' => (string) config('services.gemini.model', 'gemini-3.5-flash-lite'),
                'router_model' => (string) config('services.gemini.router_model', 'gemini-3.5-flash-lite'),
                'allowed_domains' => ['departments', 'programs', 'teachers', 'library', 'school_info'],
                'custom_faq' => [
                    ['question' => 'What programs does Atlas STEM Academy offer?', 'answer' => 'We focus on Olympiad Algorithms, Competitive Robotics, and technical language tracks.'],
                ],
                'monthly_token_budget' => 300000,
                'daily_token_budget' => 30000,
                'per_user_daily_token_limit' => 4000,
                'per_user_daily_request_limit' => 25,
                'temperature' => 0.25,
                'max_output_tokens' => 400,
                'strict_grounding' => true,
                'widget_color' => '#0f766e',
                'widget_position' => 'bottom-right',
            ]
        );

        return [$school, $depts];
    }

    private function attachSchoolMember(
        string $schoolId,
        string $userId,
        string $role,
        bool $isDefault,
        ?string $departmentId = null
    ): void {
        $exists = DB::table('school_user')
            ->where('school_id', $schoolId)
            ->where('user_id', $userId)
            ->exists();

        if ($exists) {
            DB::table('school_user')
                ->where('school_id', $schoolId)
                ->where('user_id', $userId)
                ->update([
                    'role' => $role,
                    'is_default' => $isDefault,
                    'department_id' => $departmentId,
                    'updated_at' => now(),
                ]);

            return;
        }

        DB::table('school_user')->insert([
            'id' => (string) Str::uuid(),
            'school_id' => $schoolId,
            'user_id' => $userId,
            'department_id' => $departmentId,
            'role' => $role,
            'is_default' => $isDefault,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    /**
     * @param  array<string, mixed>  $attrs
     */
    private function upsertUser(
        array $attrs,
        string $phone,
        int $walletBalance,
        School $school,
        string $schoolRole,
        ?Department $dept = null
    ): User {
        $parentId = $attrs['user_id'] ?? null;
        unset($attrs['user_id']);

        $user = User::query()->withTrashed()->updateOrCreate(
            ['email' => $attrs['email']],
            array_merge($attrs, [
                'password' => 'demo1234',
                'school_id' => $school->id,
                'department_id' => $dept?->id,
            ])
        );

        if ($user->trashed()) {
            $user->restore();
        }

        $user->forceFill(array_filter([
            'email_verified_at' => $user->email_verified_at ?? now(),
            'user_id' => $parentId,
        ], static fn ($value) => $value !== null))->save();

        $wallet = Wallet::query()->where('user_id', $user->id)->first() ?? new Wallet();
        $wallet->forceFill([
            'user_id' => $user->id,
            'balance' => $walletBalance,
        ])->save();

        PhoneNumber::query()->firstOrCreate([
            'user_id' => $user->id,
            'value' => $phone,
        ]);

        $this->attachSchoolMember($school->id, $user->id, $schoolRole, true, $dept?->id);

        return $user;
    }
}
