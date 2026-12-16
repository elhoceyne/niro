<?php

namespace App\Http\Controllers;

use App\Http\Requests\Auth\ChangePasswordRequest;
use App\Http\Requests\Auth\ChangeProfilePictureRequest;
use App\Http\Requests\Auth\CreateUserRequest;
use App\Http\Requests\Auth\FirebaseGoogleLoginRequest;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\ResentVerificationRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Requests\Auth\VerifyEmailRequest;
use App\Mail\ForgotPasswordEmail;
use App\Mail\VerifyEmail;
use App\Mail\WelcomeEmail;
use App\Models\Activity;
use App\Models\Client;
use App\Models\Level;
use App\Models\Notification;
use App\Models\School;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\Teacher;
use App\Models\User;
use App\Services\FirebaseTokenVerifier;
use App\Services\TenantContext;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Passport\Token;

class AuthController extends Controller
{
    public function login(LoginRequest $request)
    {
        $validated = $request->validated();

        if (!Auth::attempt([
            'email' => $validated['email'],
            'password' => $validated['password'],
        ])) {
            return response()->json(['message' => 'Invalid credentials'], Response::HTTP_UNAUTHORIZED);
        }

        $user = User::with(['profile_picture', 'permissions', 'wallet', 'student:id,user_id'])
            ->where('email', $validated['email'])
            ->first();

        if ($user->role !== 'admin') {
            $associatedSchools = School::query()
                ->where('owner_id', $user->id)
                ->orWhereHas('members', fn ($m) => $m->where('users.id', $user->id))
                ->get(['id', 'name', 'status']);

            if ($associatedSchools->isNotEmpty()) {
                $hasUsable = $associatedSchools->contains(
                    fn ($s) => in_array(strtolower((string) $s->status), ['active', 'trial'], true)
                );

                if (! $hasUsable) {
                    $primaryStatus = strtolower((string) ($associatedSchools->first()->status ?? 'pending'));
                    $message = match ($primaryStatus) {
                        'rejected' => 'Your school registration was rejected. Please contact Niro support.',
                        'suspended' => 'Your school account is currently suspended. Please contact Niro support.',
                        default => 'Your school registration is pending Super Admin validation.',
                    };

                    return response()->json([
                        'message' => $message,
                        'school_status' => $primaryStatus,
                    ], Response::HTTP_FORBIDDEN);
                }
            }
        }

        $remember = $request->boolean('remember_me');
        Auth::login($user, $remember);
        $accessToken = $user->createToken('API Token');
        $token = $accessToken->token;

        $platformPermissions = $user->role === 'admin'
            ? ['*']
            : $user->permissions->whereNull('school_id')->pluck('name')->values()->all();

        $data = [
            'id' => $user->id,
            'role' => $user->role,
            'student_id' => $user->student?->id,
            'verified' => $user->hasVerifiedEmail(),
            'token' => $accessToken->accessToken,
            'access_token_id' => $token->id,
            'profile_picture' => $user->profile_picture,
            'permissions' => $user->permissions,
            'platform_permissions' => $platformPermissions,
            'user' => [
                'id' => $user->id,
                'firstname' => $user->firstname,
                'lastname' => $user->lastname,
                'email' => $user->email,
                'role' => $user->role,
                'school_id' => $user->school_id,
                'student_id' => $user->student?->id,
                'gender' => $user->gender,
                'verified' => $user->hasVerifiedEmail(),
                'profile_picture' => $user->profile_picture,
                'wallet' => $user->wallet,
                'permissions' => $user->permissions,
                'platform_permissions' => $platformPermissions,
            ],
        ];

        $user->activities()->create([
            'details' => 'login',
            'user_agent' => $validated['userAgent'] ?? $request->userAgent(),
            'ip_address' => $request->ip(),
            'location' => $validated['location'] ?? null,
            'access_token_id' => $token->id,
        ]);

        return response()->json($data, Response::HTTP_OK);
    }

    public function bootstrap(Request $request)
    {
        $user = auth('api')->user() ?? $request->user();

        if (!$user) {
            return response()->json(['message' => 'Unauthenticated'], Response::HTTP_UNAUTHORIZED);
        }

        $user->load(['profile_picture', 'wallet', 'permissions', 'student:id,user_id']);
        $user->setAttribute('student_id', $user->student?->id);
        $unreadNotifications = $user->received_notifications()
            ->where('displayed', false)
            ->get();

        $hasDepartmentCounts = method_exists(\App\Models\Department::class, 'groups')
            && method_exists(\App\Models\Department::class, 'students');

        $schoolsQuery = School::query()
            ->with(['departments' => function ($q) use ($hasDepartmentCounts) {
                $q->orderBy('sort_order');
                if ($hasDepartmentCounts) {
                    $q->withCount(['groups', 'students']);
                }
            }])
            ->orderBy('name');

        if ($user->role !== 'admin') {
            $assignedIds = \App\Models\NiroEmployeeSchool::query()
                ->where('employee_user_id', $user->id)
                ->pluck('school_id')
                ->all();
            $schoolsQuery->where(function ($q) use ($user, $assignedIds) {
                $q->where('owner_id', $user->id)
                    ->orWhereHas('members', fn ($m) => $m->where('users.id', $user->id));
                if ($assignedIds !== []) {
                    $q->orWhereIn('id', $assignedIds);
                }
            });
        }

        $platformPermissions = $user->role === 'admin'
            ? ['*']
            : $user->permissions->whereNull('school_id')->pluck('name')->values()->all();
        $user->setAttribute('platform_permissions', $platformPermissions);

        $schools = $schoolsQuery->get();
        if (! $hasDepartmentCounts) {
            $deptIds = $schools->flatMap(fn ($s) => $s->departments->pluck('id'))->filter()->values()->all();
            if ($deptIds !== []) {
                $groupCounts = \App\Models\Group::withoutGlobalScope('tenant')
                    ->whereIn('department_id', $deptIds)
                    ->selectRaw('department_id, COUNT(*) as aggregate')
                    ->groupBy('department_id')
                    ->pluck('aggregate', 'department_id');

                $studentCounts = Student::query()
                    ->join('users', 'students.user_id', '=', 'users.id')
                    ->whereIn('users.department_id', $deptIds)
                    ->whereNull('users.deleted_at')
                    ->selectRaw('users.department_id as department_id, COUNT(DISTINCT students.id) as aggregate')
                    ->groupBy('users.department_id')
                    ->pluck('aggregate', 'department_id');

                foreach ($schools as $schoolItem) {
                    foreach ($schoolItem->departments as $dept) {
                        $dept->setAttribute('groups_count', (int) ($groupCounts[$dept->id] ?? 0));
                        $dept->setAttribute('students_count', (int) ($studentCounts[$dept->id] ?? 0));
                    }
                }
            }
        }
        $tenant = app(TenantContext::class);
        $requestedSchoolId = $tenant->schoolId();
        if ($requestedSchoolId !== null && $user->role !== 'admin' && !$schools->contains('id', $requestedSchoolId)) {
            return response()->json(['message' => 'You do not have access to this school.'], Response::HTTP_FORBIDDEN);
        }

        $activeSchoolId = $requestedSchoolId ?? $user->school_id ?? $schools->first()?->id;
        $activeDepartmentId = $tenant->departmentId() ?? $user->department_id;

        return response()->json([
            'user' => $user,
            'unread_notifications' => $unreadNotifications,
            'unread_count' => $unreadNotifications->count(),
            'schools' => $schools,
            'active_school_id' => $activeSchoolId,
            'active_department_id' => $activeDepartmentId,
        ], Response::HTTP_OK);
    }

    public function show($id)
    {
        $user = User::with(['activities', 'profile_picture'])->findOrFail($id);

        return response()->json($user, Response::HTTP_OK);
    }

    public function revoke(Request $request, $id)
    {
        $user_id = $request->user()->id;

        Activity::where('access_token_id', $id)->where('user_id', $user_id)->update(['status' => 'revoked']);
        $token = Token::find($id);

        if (!$token) {
            return response()->json(['message' => 'Token not found'], Response::HTTP_NOT_FOUND);
        }

        $token->revoke();

        return response()->json(['message' => 'Token has been revoked'], Response::HTTP_OK);
    }

    public function clear_activities(Request $request)
    {
        $user_id = $request->user()->id;

        Activity::where('status', '!=', 'active')->where('user_id', $user_id)->delete();

        return response()->json(['message' => 'Activities cleared'], Response::HTTP_OK);
    }

    public function register(Request $request)
    {
        return DB::transaction(function () use ($request) {
            $user = User::create([
                'id' => $request->id,
                'firstname' => $request->firstname,
                'lastname' => $request->lastname,
                'address' => $request->address,
                'birthplace' => $request->birthplace,
                'birthdate' => $request->birthdate,
                'email' => $request->email,
                'password' => Hash::make($request->password),
                'code' => Str::upper(Str::random(6)),
                'gender' => $request->gender,
            ]);

            $user->phone_numbers()->delete();
            $user->phone_numbers()->createMany(
                collect($request->phone_numbers ?? [])
                    ->map(fn ($phone) => ['value' => $phone])
                    ->toArray()
            );

            $this->assignDefaultProfilePicture($user);

            $data = [
                'url' => env('APP_URL') . '/api/email/verify?id=' . $user->id . '&code=' . $user->code,
                'firstname' => $request->firstname,
                'lastname' => $request->lastname,
                'birthplace' => $request->birthplace,
                'birthdate' => $request->birthdate,
                'email' => $user->email,
                'code' => $user->code,
                'gender' => $request->gender,
            ];

            try {
                Mail::to($user)->queue(new VerifyEmail($data));
            } catch (\Throwable $th) {
            }

            return response()->json($data, Response::HTTP_OK);
        });
    }

    public function create(Request $request)
    {
        return DB::transaction(function () use ($request) {
            $password = Str::upper(Str::random(6));
            $user = User::create([
                'id' => $request->id,
                'firstname' => $request->firstname,
                'lastname' => $request->lastname,
                'address' => $request->address,
                'birthplace' => $request->birthplace,
                'birthdate' => $request->birthdate,
                'email' => $request->email,
                'password' => Hash::make($password),
                'gender' => $request->gender,
            ]);

            $user->phone_numbers()->delete();
            $user->phone_numbers()->createMany(
                collect($request->phone_numbers ?? [])
                    ->map(fn ($phone) => ['value' => $phone])
                    ->toArray()
            );

            $this->assignDefaultProfilePicture($user);

            $data = [
                'url' => env('APP_URL') . '/api/email/verify?id=' . $user->id . '&code=' . $user->password,
                'firstname' => $request->firstname,
                'lastname' => $request->lastname,
                'birthplace' => $request->birthplace,
                'birthdate' => $request->birthdate,
                'email' => $user->email,
                'code' => $password,
                'gender' => $request->gender,
            ];

            try {
                $user->save();
                Mail::to($user)->queue(new WelcomeEmail($data));
            } catch (\Throwable $th) {
            }

            return response()->json(['message' => 'User created successfully'], Response::HTTP_CREATED);
        });
    }

    public function update(Request $request, $id = null)
    {
        $validated = $request->validate([
            'firstname' => ['required', 'string', 'max:255'],
            'lastname' => ['required', 'string', 'max:255'],
            'address' => ['required', 'string', 'max:255'],
            'birthdate' => ['required', 'string', 'max:255'],
            'birthplace' => ['required', 'string', 'max:255'],
            'gender' => ['required', 'in:male,female'],
        ]);

        return DB::transaction(function () use ($request, $validated, $id) {
            $user = $id ? User::find($id) : User::find($request->user()->id);
            if (!$user) {
                return response()->json(['message' => 'User not found'], Response::HTTP_NOT_FOUND);
            }

            $user->update($validated);

            return response()->json(['message' => 'User updated successfully'], Response::HTTP_OK);
        });
    }

    public function logout(Request $request)
    {
        $user = User::find($request->user()->id);
        if ($user) {
            Activity::where('user_id', $user->id)->update(['status' => 'revoked']);
            $user->tokens()->delete();

            return response()->json(['message' => 'Logged out successfully'], Response::HTTP_OK);
        }

        return response()->json(['message' => 'Forbidden'], Response::HTTP_FORBIDDEN);
    }

    public function restpassword(ResetPasswordRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated) {
            $user = User::where('email', $validated['email'])->first();
            if (!$user) {
                return response()->json(['message' => 'User not found'], Response::HTTP_NOT_FOUND);
            }

            if ($validated['code'] != $user->code) {
                return response()->json(['message' => 'wrong code'], Response::HTTP_UNPROCESSABLE_ENTITY);
            }

            $user->markEmailAsVerified();
            $user->code = null;
            $user->password = Hash::make($validated['password']);
            $user->save();

            return response()->json(['message' => 'Password reset successfully'], Response::HTTP_OK);
        });
    }

    public function forgotpassword(ForgotPasswordRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated) {
            $user = User::where('email', $validated['email'])->first();
            if (!$user) {
                return response()->json(['message' => 'User not found'], Response::HTTP_NOT_FOUND);
            }

            $url = '';
            $user->code = Str::random(6);
            $user->save();

            try {
                $data = [
                    'firstname' => $user->firstname,
                    'lastname' => $user->lastname,
                    'email' => $user->email,
                    'code' => $user->code,
                    'url' => $url,
                ];
                Mail::to($user)->queue(new ForgotPasswordEmail($data));
            } catch (\Throwable $th) {
            }

            return response()->json(['message' => 'Reset code sent'], Response::HTTP_OK);
        });
    }

    public function verify(VerifyEmailRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated) {
            $user = User::where('email', $validated['email'])->first();
            if (!$user) {
                return response()->json(['message' => 'User not found'], Response::HTTP_NOT_FOUND);
            }

            if ($user->hasVerifiedEmail()) {
                return response()->json('Email Already Verified', Response::HTTP_OK);
            }

            if ($validated['code'] == $user->code) {
                $user->markEmailAsVerified();
                $user->code = null;
                $user->save();

                return response()->json(['message' => 'verified'], Response::HTTP_OK);
            }

            return response()->json(
                ['message' => 'Invalid verification code.'],
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        });
    }

    public function resent_verification(ResentVerificationRequest $request)
    {
        $validated = $request->validated();

        $user = User::where('email', $validated['email'])->first();
        if (!$user) {
            return response()->json(['message' => 'User not found'], Response::HTTP_NOT_FOUND);
        }

        if ($user->hasVerifiedEmail()) {
            return response()->json('Email Already Verified', Response::HTTP_OK);
        }

        try {
            $user->code = Str::upper(Str::random(6));
            $user->save();
            $data = [
                'url' => env('APP_URL') . '/api/email/verify?id=' . $user->id . '&code=' . $user->code,
                'firstname' => $user->firstname,
                'lastname' => $user->lastname,
                'email' => $user->email,
                'code' => $user->code,
            ];
            Mail::to($user)->queue(new VerifyEmail($data));
        } catch (\Throwable $th) {
        }

        return response()->json('Code sent', Response::HTTP_OK);
    }

    public function email_verified(Request $request)
    {
        $user = User::where('email', $request->email)->first();
        if (!$user) {
            $user = User::where('id', $request->id)->first();
        }
        if (!$user) {
            return response()->json(['message' => 'User not found'], Response::HTTP_NOT_FOUND);
        }

        return response()->json(['verified' => $user->hasVerifiedEmail()], Response::HTTP_OK);
    }

    public function firebase_google_login(FirebaseGoogleLoginRequest $request, FirebaseTokenVerifier $verifier)
    {
        $validated = $request->validated();

        try {
            $claims = $verifier->verifyIdToken($validated['id_token']);
        } catch (\Throwable $th) {
            return response()->json([
                'message' => $th->getMessage() ?: 'Invalid Google authentication token.',
            ], Response::HTTP_UNAUTHORIZED);
        }

        $school = app(TenantContext::class)->school();

        $user = DB::transaction(function () use ($claims, $validated, $school) {
            $existing = User::where('email', $claims['email'])->first();

            if ($existing) {
                if (!$existing->hasVerifiedEmail()) {
                    $existing->markEmailAsVerified();
                }
                if ($school) {
                    if (!$existing->school_id) {
                        $existing->school_id = $school->id;
                        $existing->save();
                    }
                    $existing->schools()->syncWithoutDetaching([
                        $school->id => [
                            'role' => $existing->role,
                            'is_default' => (string) $existing->school_id === (string) $school->id,
                        ],
                    ]);
                }
                $existing->wallet()->firstOrCreate([], ['balance' => 0]);

                return $existing;
            }

            $fullName = trim((string) ($claims['name'] ?? ''));
            $parts = $fullName !== '' ? preg_split('/\s+/', $fullName, 2) : [];
            $localPart = Str::before($claims['email'], '@');
            $firstname = $parts[0] ?? ($localPart !== '' ? $localPart : 'Niro');
            $lastname = $parts[1] ?? 'User';
            $role = $validated['role'] ?? 'student';

            $created = User::create([
                'email' => $claims['email'],
                'firstname' => $firstname,
                'lastname' => $lastname,
                'birthplace' => '',
                'birthdate' => '',
                'gender' => 'male',
                'role' => $role,
                'school_id' => $school?->id,
                'password' => Hash::make(Str::random(32)),
            ]);
            $created->markEmailAsVerified();

            if ($school) {
                $created->schools()->syncWithoutDetaching([
                    $school->id => [
                        'role' => $created->role,
                        'is_default' => true,
                    ],
                ]);
            }

            $created->wallet()->firstOrCreate([], ['balance' => 0]);

            if ($role === 'student') {
                $created->student()->save(new Student());
            } elseif ($role === 'supervisor') {
                $created->supervisor()->save(new Supervisor());
            } elseif ($role === 'client') {
                $created->client()->save(new Client());
            }

            $this->assignDefaultProfilePicture($created);

            return $created;
        });

        $user->load(['profile_picture', 'permissions', 'wallet', 'student:id,user_id']);

        $remember = $request->boolean('remember_me');
        Auth::login($user, $remember);
        $accessToken = $user->createToken('API Token');
        $token = $accessToken->token;

        $user->activities()->create([
            'details' => 'google_login',
            'user_agent' => $validated['userAgent'] ?? $request->userAgent(),
            'ip_address' => $request->ip(),
            'location' => $validated['location'] ?? null,
            'access_token_id' => $token->id,
        ]);

        return response()->json([
            'id' => $user->id,
            'role' => $user->role,
            'student_id' => $user->student?->id,
            'verified' => $user->hasVerifiedEmail(),
            'token' => $accessToken->accessToken,
            'access_token_id' => $token->id,
            'profile_picture' => $user->profile_picture,
            'permissions' => $user->permissions,
            'user' => [
                'id' => $user->id,
                'firstname' => $user->firstname,
                'lastname' => $user->lastname,
                'email' => $user->email,
                'role' => $user->role,
                'school_id' => $user->school_id,
                'student_id' => $user->student?->id,
                'gender' => $user->gender,
                'verified' => $user->hasVerifiedEmail(),
                'profile_picture' => $user->profile_picture,
                'wallet' => $user->wallet,
                'permissions' => $user->permissions,
            ],
        ], Response::HTTP_OK);
    }

    public function change_password(ChangePasswordRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($request, $validated) {
            $user = User::findOrFail($request->user()->id);

            if (!Hash::check($validated['old_password'], $user->password)) {
                return response()->json(['message' => 'Old password is incorrect'], Response::HTTP_UNAUTHORIZED);
            }

            $user->password = Hash::make($validated['password']);
            $user->save();

            Notification::create([
                'type' => 'info',
                'title' => 'Password Changed',
                'content' => 'Your password has been changed at ' . Carbon::now(),
                'displayed' => false,
                'user_id' => $user->id,
            ]);

            return response()->json(['message' => 'Password changed successfully'], Response::HTTP_OK);
        });
    }

    public function verify_token(Request $request)
    {
        $data = ['user' => User::find($request->user()->id)];

        return response()->json($data, Response::HTTP_OK);
    }

    public function change_profile_picture(ChangeProfilePictureRequest $request, $id = null)
    {
        $request->validated();

        return DB::transaction(function () use ($request, $id) {
            $targetId = $id ?: $request->user()->id;
            $user = User::with('profile_picture')->findOrFail($targetId);

            if ($user->profile_picture && Storage::exists($user->profile_picture->url)) {
                Storage::delete($user->profile_picture->url);
            }

            $file = $request->file('profile_picture');

            if ($file) {
                $file_name = substr(bin2hex(random_bytes(32)), 0, 64);
                $file_url = '/avatars/' . $file_name . '.' . $file->extension();
                Storage::put($file_url, file_get_contents($file));
                $user->profile_picture()->updateOrCreate([], ['url' => $file_url]);

                return response()->json(['message' => 'Profile picture updated successfully'], Response::HTTP_OK);
            }

            return response()->json(['message' => 'Profile picture was missing, please upload image'], Response::HTTP_BAD_REQUEST);
        });
    }

    public function users(Request $request)
    {
        $ids = $request->input('ids', []);
        $users = User::with(['profile_picture'])->whereIn('id', is_array($ids) ? $ids : [])->get();

        return response()->json($users, Response::HTTP_OK);
    }

    public function getFile(Request $request)
    {
        $url = $request->query('url', $request->input('url'));
        if ($url && Storage::exists($url)) {
            $path = Storage::path($url);
            if (is_file($path)) {
                return response()->file($path);
            }

            return Storage::response($url);
        }

        return response()->json(['message' => 'File not found'], Response::HTTP_NOT_FOUND);
    }

    public function getFileById($id)
    {
        $user = User::with('profile_picture')->findOrFail($id);
        $url = $user->profile_picture?->url;
        if ($url && Storage::exists($url)) {
            $path = Storage::path($url);
            if (is_file($path)) {
                return response()->file($path);
            }

            return Storage::response($url);
        }

        return response()->json(['message' => 'File not found'], Response::HTTP_NOT_FOUND);
    }

    public function create_user(CreateUserRequest $request, $id)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated, $id) {
            $user = User::create([
                'id' => $id,
                'email' => $validated['email'],
                'firstname' => $validated['firstname'],
                'lastname' => $validated['lastname'],
                'birthplace' => $validated['birthplace'],
                'birthdate' => $validated['birthdate'],
                'address' => $validated['address'],
                'role' => $validated['role'],
                'gender' => $validated['gender'],
                'password' => Hash::make($validated['password'] ?? Str::random(16)),
            ]);

            $user->phone_numbers()->delete();
            $user->phone_numbers()->createMany(
                collect($validated['phone_numbers'] ?? [])
                    ->map(fn ($phone) => ['value' => $phone])
                    ->toArray()
            );

            if ($user->role === 'student') {
                $level = Level::findOrFail($validated['level_id']);
                $student = new Student();
                $user->student()->save($student);
                $level->students()->save($student);
            } elseif ($user->role === 'supervisor') {
                $user->supervisor()->save(new Supervisor());
            }

            return response()->json($user->load(['phone_numbers']), Response::HTTP_CREATED);
        });
    }

    public function verify_user_existence(Request $request, $id)
    {
        $user = User::findOrFail($id);
        if ($user) {
            return response()->json(['message' => 'found'], Response::HTTP_OK);
        }

        return response()->json(['message' => 'not registered'], Response::HTTP_NOT_FOUND);
    }

    public function store(RegisterRequest $request)
    {
        $validated = $request->validated();

        $school = app(TenantContext::class)->school();

        return DB::transaction(function () use ($request, $validated, $school) {
            $user = User::create([
                'email' => $validated['email'],
                'firstname' => $validated['firstname'],
                'lastname' => $validated['lastname'],
                'address' => $validated['address'] ?? null,
                'birthplace' => $validated['birthplace'],
                'birthdate' => $validated['birthdate'],
                'role' => $validated['role'],
                'gender' => $validated['gender'],
                'school_id' => $school?->id,
                'password' => Hash::make($validated['password']),
                'code' => Str::upper(Str::random(6)),
            ]);

            if ($school) {
                $user->schools()->syncWithoutDetaching([
                    $school->id => [
                        'role' => $user->role,
                        'is_default' => true,
                    ],
                ]);
            }

            $user->phone_numbers()->delete();
            $user->phone_numbers()->createMany(
                collect($validated['phone_numbers'] ?? [])
                    ->map(fn ($phone) => ['value' => $phone])
                    ->toArray()
            );

            if ($user->role === 'teacher') {
                $user->teacher()->save(new Teacher([
                    'modules' => implode('|', $request->input('modules', [])),
                    'levels' => implode('|', $request->input('levels', [])),
                    'percentage' => $request->input('percentage', 0),
                ]));
            } elseif ($user->role === 'student') {
                $level = Level::findOrFail($validated['level_id']);
                $student = new Student();
                $user->student()->save($student);
                $level->students()->save($student);
            } elseif ($user->role === 'supervisor') {
                $user->supervisor()->save(new Supervisor());
            }

            $this->assignDefaultProfilePicture($user);

            $data = [
                'url' => env('APP_URL') . '/api/email/verify?id=' . $user->id . '&code=' . $user->code,
                'firstname' => $validated['firstname'],
                'lastname' => $validated['lastname'],
                'birthplace' => $validated['birthplace'],
                'birthdate' => $validated['birthdate'],
                'email' => $user->email,
                'code' => $user->code,
                'gender' => $validated['gender'],
            ];

            try {
                Mail::to($user)->queue(new VerifyEmail($data));
            } catch (\Throwable $th) {
            }

            return response()->json($data, Response::HTTP_OK);
        });
    }

    private function assignDefaultProfilePicture(User $user): void
    {
        $content = Storage::get('default-profile-picture.jpeg');
        if ($content !== null) {
            $file_name = substr(bin2hex(random_bytes(32)), 0, 64);
            $file_url = '/avatars/' . $file_name . '.jpeg';
            Storage::put($file_url, $content);
            $user->profile_picture()->updateOrCreate([], ['url' => $file_url]);
        }
    }
}
