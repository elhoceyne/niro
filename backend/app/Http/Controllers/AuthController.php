<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Mail\ForgotPasswordEmail;
use App\Mail\VerifyEmail;
use App\Mail\WelcomeEmail;
use App\Models\Activity;
use App\Models\File;
use App\Models\Level;
use App\Models\Notification;
use App\Models\PhoneNumber;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\Teacher;
use Laravel\Passport\Token;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Http\Response;

use Illuminate\Support\Facades\DB;

class AuthController extends Controller
{

    public function login(Request $request)
    {
        if (
            Auth::attempt([
                'email' => $request->email,
                'password' => $request->password,
            ])
        ) {
            $user = User::where('email', $request->email)->first();

            $remember = $request->remember_me;
            Auth::login($user, $remember);
            $accessToken = $user->createToken('API Token');
            $token = $accessToken->token;
            $data = [
                'id' => $user->id,
                'verified' => $user->hasVerifiedEmail(),
                'token' => $accessToken->accessToken,
                'access_token_id' => $token->id,
                'profile_picture' => $user->profile_picture,
            ];
            $user->activities()->save(Activity::create([
                'details' => "login",
                'user_agent' => $request->userAgent,
                'ip_address' => $request->ip(),
                'location' => $request->location,
                'access_token_id' => $token->id,
            ]));

            return response()->json($data, 200);
        } else {
            return abort(400);
        }
    }
    public function show($id)
    {
        $user = User::with(['activities', 'profile_picture'])->find($id);
        return response()->json($user, 200);
    }
    public function revoke(Request $request, $id)
    {
        $user_id = $request->user()->id;

        Activity::where('access_token_id', $id)->where('user_id', $user_id)->update(['status' => "revoked"]);
        $token = Token::find($id);

        if (!$token) {
            return response()->json(['message' => 'Token not found'], 404);
        }

        $token->revoke();

        return response()->json(['message' => 'Token has been revoked'], 200);
    }
    public function clear_activities(Request $request)
    {
        $user_id = $request->user()->id;

        Activity::where('status', '!=', 'active')->where('user_id', $user_id)->delete();

        return response()->json(['message' => 'Token has been revoked'], 200);
    }
    public function register(Request $request)
    {
        return DB::transaction(function () use ($request) {
            $user = User::create([
                'id' => $request->id,
                'firstname' => $request->firstname,
                'lastname' => $request->lastname,
                'birthplace' => $request->birthplace,
                'birthdate' => $request->birthdate,
                'email' => $request->email,
                'password' => Hash::make($request->password),
                'code' => Str::upper(Str::random(6)),
                'gender' => $request->gender,
            ]);
            $user->phone_number()->save(new PhoneNumber([
                'value' => $request->phone_number,
            ]));

            $content = Storage::get('default-profile-picture.jpeg');

            $bytes = random_bytes(ceil(64 / 2));
            $hex = bin2hex($bytes);
            $file_name = substr($hex, 0, 64);
            $file_url = '/avatars/' .  $file_name . '.jpeg';
            Storage::put($file_url, $content);
            $user->profile_picture()->updateOrCreate(['url' => $file_url]);

            try {
                $data = [
                    'url' =>
                    env('APP_URL') .
                        '/api/email/verify?id=' .
                        $user->id .
                        '&code=' .
                        $user->code,
                    'firstname' => $request->firstname,
                    'lastname' => $request->lastname,
                    'birthplace' => $request->birthplace,
                    'birthdate' => $request->birthdate,
                    'email' => $user->email,
                    'code' => $user->code,
                    'value' => $request->phone_number,
                    'gender' => $request->gender,
                ];
                Mail::to($user)->queue(new VerifyEmail($data));
            } catch (\Throwable $th) {
            }
            return response()->json($data, 200);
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
                'birthplace' => $request->birthplace,
                'birthdate' => $request->birthdate,
                'email' => $request->email,
                'password' => Hash::make($password),
                'gender' => $request->gender,
            ]);

            $user->phone_number()->save(new PhoneNumber([
                'value' => $request->phone_number,
            ]));
            $content = Storage::get('default-profile-picture.jpeg');

            $bytes = random_bytes(ceil(64 / 2));
            $hex = bin2hex($bytes);
            $file_name = substr($hex, 0, 64);
            $file_url = '/avatars/' .  $file_name . '.jpeg';
            Storage::put($file_url, $content);
            $user->profile_picture()->updateOrCreate(['url' => $file_url]);

            try {
                $data = [
                    'url' =>
                    env('APP_URL') .
                        '/api/email/verify?id=' .
                        $user->id .
                        '&code=' .
                        $user->password,
                    'firstname' => $request->firstname,
                    'lastname' => $request->lastname,
                    'birthplace' => $request->birthplace,
                    'birthdate' => $request->birthdate,
                    'email' => $user->email,
                    'code' => $password,
                    'value' => $request->phone_number,
                    'gender' => $request->gender,
                ];
                $user->save();
                Mail::to($user)->queue(new WelcomeEmail($data));
            } catch (\Throwable $th) {
            }
            return response()->json(200);
        });
    }
    public function update(Request $request, $id = null)
    {
        $request->validate([
            'firstname' => ['required', 'string', 'max:255'],
            'lastname' => ['required', 'string', 'max:255'],
            'birthdate' => ['required', 'string', 'max:255'],
            'birthplace' => ['required', 'string', 'max:255'],
            'gender' => ['required', 'in:male,female'],
        ]);
        return DB::transaction(function () use ($request, $id) {
            if ($id) {
                $user = User::find($id);
            } else {
                $user = User::find($request->user()->id);
            }
            if (!$user) {
                abort(404);
            }

            $user->update([
                'firstname' => $request->firstname,
                'lastname' => $request->lastname,
                'birthplace' => $request->birthplace,
                'birthdate' => $request->birthdate,
                'gender' => $request->gender,
            ]);

            return response()->json(200);
        });
    }
    public function logout(Request $request)
    {
        $user = User::find($request->user()->id);
        if ($user) {
            Activity::where('user_id', $user->id)->update(['status' => "revoked"]);
            $user->tokens()->delete();
            return response(200);
        } else {
            abort(403);
        }
    }
    public function restpassword(Request $request)
    {
        $request->validate([
            'code' => 'required|string',
            'email' => 'required|string',
            'password' => ['required', 'confirmed'],
        ]);
        return DB::transaction(function () use ($request) {
            $user = User::where('email', $request->email)->first();
            if (!$user) {
                abort(404);
            }
            if ($request->code != $user->code) {
                $message = 'wrong code';
                abort(401, $message);
            } else {
                $user->markEmailAsVerified();
                $user->code = null;
                $user->password = Hash::make($request->input('password'));
                $user->save();
            }

            return response(200);
        });
    }
    public function forgotpassword(Request $request)
    {
        $request->validate([
            'email' => 'required|string',
        ]);
        return DB::transaction(function () use ($request) {
            $user = User::where('email', $request->email)->first();
            if (!$user) {
                abort(404);
            }
            $url = '';
            $user->code = Str::random(6);

            $user->save();
            try {
                //code...
                // Email the user new password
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

            return response(200);
        });
    }
    public function verify(Request $request)
    {
        $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
            'code' => ['required', 'string'],
        ]);
        return DB::transaction(function () use ($request) {
            $user = User::where('email', $request->email)->first();
            if (!$user) {
                abort(404);
            } else {
                if ($user->hasVerifiedEmail()) {
                    return response()->json('Email Already Verified', 200);
                } elseif ($request->code == $user->code) {
                    $user->markEmailAsVerified();
                    $user->code = null;
                    $user->save();
                    $data = [
                        'message' => 'verified',
                    ];
                    return response()->json($data, 200);
                } else {
                    return response()->json(
                        'the code you have entered is wrong',
                        403
                    );
                }
            }
        });
    }
    public function resent_verification(Request $request)
    {
        $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
        ]);
        $user = User::where('email', $request->email)->first();
        if (!$user) {
            abort(404);
        }
        if ($user->hasVerifiedEmail()) {
            return response()->json('Email Already Verified', 200);
        } else {
            try {
                //code...
                $user->code = Str::upper(Str::random(6));
                $user->save();
                $data = [
                    'url' =>
                    env('APP_URL') .
                        '/api/email/verify?id=' .
                        $user->id .
                        '&code=' .
                        $user->code,
                    'firstname' => $user->firstname,
                    'lastname' => $user->lastname,
                    'email' => $user->email,
                    'code' => $user->code,
                ];
                Mail::to($user)->queue(new VerifyEmail($data));
            } catch (\Throwable $th) {
            }
            return response()->json('Code sent', 200);
        }
    }
    public function email_verified(Request $request)
    {
        $user = User::where('email', $request->email)->first();
        if (!$user) {
            $user = User::where('id', $request->id)->first();
        }
        if (!$user) {
            abort(404);
        }

        return response()->json(['verified' => $user->hasVerifiedEmail()], 200);
    }
    public function provider_login(Request $request, $provider)
    {
        $user = User::where('email', $request->email)->first();
        $remember = $request->remember_me;
        Auth::login($user, $remember);
        if (!$user->hasVerifiedEmail()) {
            $user->markEmailAsVerified();
        }

        if ($provider == 'google') {
        } elseif ($provider == 'facebook') {
        }

        $data = [
            'id' => $user->id,
            'verified' => $user->hasVerifiedEmail(),
            'token' => $user->createToken('API Token')->accessToken,
        ];

        return response()->json($data, 200);
    }
    public function change_password(Request $request)
    {
        return DB::transaction(function () use ($request) {
            $user = User::find($request->user()->id);

            $request->validate([
                'old_password' => 'required',
                'password' => 'required|confirmed',
            ]);

            if (!Hash::check($request->input('old_password'), $user->password)) {
                return response()->json(['message' => 'Old password is incorrect'], 401);
            }

            $user->password = Hash::make($request->input('password'));
            $user->save();

            Notification::create([
                'type' => "info",
                'title' => "Password Changed",
                'content' => "Your password has been changed at " . Carbon::now(),
                'displayed' => false,
                'id' => $user->id,
            ]);

            return response()->json(['message' => 'Password changed successfully'], 200);
        });
    }
    public function verify_token(Request $request)
    {
        $data = ['user' => User::find($request->user()->id)];
        return response()->json($data, 200);
    }
    public function change_profile_picture(Request $request, $id = null)
    {
        return DB::transaction(function () use ($request, $id) {
            if (!$id) {
                $id = $request->user()->id;
            }
            $user = User::find($id);
            if ($user->profile_picture && Storage::exists($user->profile_picture->url)) {
                Storage::delete($user->profile_picture->url);
            }

            $file = $request->file("profile_picture");

            if ($file) {
                $bytes = random_bytes(ceil(64 / 2));
                $hex = bin2hex($bytes);
                $file_name = substr($hex, 0, 64);
                $file_url = '/avatars/' .  $file_name . $file->extension();
                Storage::put($file_url, file_get_contents($file));
                $user->profile_picture()->update(['url' => $file_url]);
                return response()->json(['message' => 'Profile picture updated successfully'], Response::HTTP_OK);
            } else {

                return response()->json(['message' => 'Profile picture was missing, please upload image'], Response::HTTP_BAD_REQUEST);
            }
            return response()->json(['message' => 'Profile picture changed successfully'], 200);
        });
    }
    public function users(Request $request)
    {
        $users = User::with(['profile_picture'])->whereIn('id', $request->ids)->get();
        return response()->json($users, 200);
    }

    public function getFile(Request $request)
    {
        $url = $request->url;
        if (Storage::exists($url)) {
            return Storage::get($url);
        } else {
            return response()->json(Response::HTTP_NOT_FOUND);
        }
    }

    public function getFileById($id)
    {
        $user  = User::findOrFail($id);
        $url = $user->profile_picture->url;
        if (Storage::exists($url)) {
            return Storage::get($url);
        } else {
            return response()->json(Response::HTTP_NOT_FOUND);
        }
    }


    public function create_user_department(Request $request)
    {
        $request->validate([
            'id' => ['required', 'uuid', 'unique:users,id'],
            'email' => ['required', 'email', 'unique:users,email'],
            'firstname' => ['required', 'string', 'max:255'],
            'lastname' => ['required', 'string', 'max:255'],
            'birthdate' => ['required', 'string', 'max:255'],
            'birthplace' => ['required', 'string', 'max:255'],
            'phone_number' => ['required', 'string', 'max:15'],
            'role' => ['required', 'string'],
            'gender' => ['required', 'in:male,female'],
            'level_id' => ['required_if:role,student', 'exists:levels,id'],
        ]);
        return DB::transaction(function () use ($request) {
            $user = User::create([
                'id' => $request->id,
                'email' => $request->email,
                'firstname' => $request->firstname,
                'lastname' => $request->lastname,
                'birthplace' => $request->birthplace,
                'birthdate' => $request->birthdate,
                'role' => $request->role,
                'gender' => $request->gender,
            ]);
            $user->phone_number()->save(new PhoneNumber([
                'phone_number' => $request->phone_number,
            ]));
            if ($user->role == 'student') {
                $level = Level::findOrFail($request->level_id);
                $student = new Student();
                $user->student()->save($student);
                $level->students()->save($student);
            } elseif ($user->role == 'supervisor') {
                $user->supervisor()->save(new Supervisor());
            }
        });
    }

    public function create_user(Request $request, $id)
    {
        $request->validate([
            'id' => ['required', 'uuid', 'unique:users,id'],
            'email' => ['required', 'email', 'unique:users,email'],
            'firstname' => ['required', 'string', 'max:255'],
            'lastname' => ['required', 'string', 'max:255'],
            'birthdate' => ['required', 'string', 'max:255'],
            'birthplace' => ['required', 'string', 'max:255'],
            'role' => ['required', 'string'],
            'phone_number' => ['required', 'string', 'max:15'],
            'gender' => ['required', 'in:male,female'],
            'level_id' => ['required_if:role,student', 'exists:levels,id'],
        ]);
        return DB::transaction(function () use ($request, $id) {
            $user = User::create([
                'id' => $id,
                'email' => $request->email,
                'firstname' => $request->firstname,
                'lastname' => $request->lastname,
                'birthplace' => $request->birthplace,
                'birthdate' => $request->birthdate,
                'role' => $request->role,
                'gender' => $request->gender,
            ]);
            $user->phone_number()->save(new PhoneNumber([
                'value' => $request->phone_number,
            ]));
            if ($user->role == 'student') {
                $level = Level::findOrFail($request->level_id);
                $student = new Student();
                $user->student()->save($student);
                $level->students()->save($student);
            } elseif ($user->role == 'supervisor') {
                $user->supervisor()->save(new Supervisor());
            }
        });
    }
    public function verify_user_existence(Request $request, $id)
    {
        $user = User::findOrFail($id);
        if ($user) {
            return response()->json(['message' => "found"], 200);
        } else {
            return response()->json(['message' => "not registered"], 200);
        }
    }

    public function store(Request $request)
    {
        $request->validate([
            'firstname' => ['required', 'string', 'max:255'],
            'lastname' => ['required', 'string', 'max:255'],
            'birthdate' => ['required', 'string', 'max:255'],
            'birthplace' => ['required', 'string', 'max:255'],
            'role' => ['required', 'string', 'max:255'],
            'phone_number' => ['required', 'string', 'max:10'],
            'gender' => 'required|in:male,female',
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users',],
            'password' => ['required', 'confirmed'],
        ]);

        return DB::transaction(function () use ($request) {
            $request->merge([
                'role' => strtolower($request->role),
            ]);

            $user = User::create([
                'email' => $request->email,
                'firstname' => $request->firstname,
                'lastname' => $request->lastname,
                'birthplace' => $request->birthplace,
                'birthdate' => $request->birthdate,
                'role' => $request->role,
                'gender' => $request->gender,
            ]);
            $user->phone_number()->save(new PhoneNumber([
                'value' => $request->phone_number,
            ]));
            if ($user->role == 'teacher') {
                $user->teacher()->save(new Teacher([
                    'modules' => implode("|", $request->modules),
                    'levels' => implode("|", $request->levels),
                    'percentage' => $request->percentage,
                ]));
            } elseif ($user->role == 'student') {
                $level = Level::find($request->level_id);
                $student = new Student();
                $user->student()->save($student);
                $level->students()->save($student);
            } elseif ($user->role == 'supervisor') {
                $user->supervisor()->save(new Supervisor());
            }


            $response = Http::withHeaders(['decode_content' => false, 'Accept' => 'application/json',])
                ->post(env('AUTH_API') . '/api/register', [
                    'client_id' => env('CLIENT_ID'),
                    'client_secret' => env('CLIENT_SECRET'),
                    'id' => $user->id,
                    'firstname' => $request->firstname,
                    'lastname' => $request->lastname,
                    'birthplace' => $request->birthplace,
                    'birthdate' => $request->birthdate,
                    'email' => $request->email,
                    'password' => $request->password,
                    'phone_number' => $request->phone_number,
                    'gender' => $request->gender,
                    'permissions' => $request->permissions,

                ]);
            if ($response->failed()) {
                $statusCode = $response->status();
                $errorBody = $response->json();
                abort($statusCode, $errorBody['message'] ?? 'Unknown error');
            }

            if ($response->serverError()) {
                abort(500, 'Server error occurred');
            }

            if ($response->clientError()) {
                abort($response->status(), 'Client error occurred');
            }
            $users = User::where('role', '<>', "student")
                ->where('role', '<>', "teacher")
                ->where('role', '<>', "supervisor")
                ->get();
            foreach ($users as $receiver) {
                $response = Http::withHeaders(['decode_content' => false, 'Accept' => 'application/json',])
                    ->post(env('AUTH_API') . '/api/notifications', [
                        'client_id' => env('CLIENT_ID'),
                        'client_secret' => env('CLIENT_SECRET'),
                        'type' => "success",
                        'title' => "New Registration",
                        'content' => $user->lastname . " " . $user->firstname . " have been registered to numidia platform",
                        'displayed' => false,
                        'id' => $receiver->id,
                        'department' => $request->annex,
                    ]);
                if ($response->failed()) {
                    $statusCode = $response->status();
                    $errorBody = $response->json();
                    abort($statusCode, $errorBody['message'] ?? 'Unknown error');
                }

                if ($response->serverError()) {
                    abort(500, 'Server error occurred');
                }

                if ($response->clientError()) {
                    abort($response->status(), 'Client error occurred');
                }
            }
            return response()->json($response->body(), 200);
        });
    }
}
