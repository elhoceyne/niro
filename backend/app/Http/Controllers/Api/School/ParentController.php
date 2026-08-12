<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Controller;
use App\Models\PhoneNumber;
use App\Models\User;
use Illuminate\Http\Request;
use App\Models\Student;
use App\Models\Supervisor;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use App\Mail\WelcomeEmail;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ParentController extends Controller
{
    public function index(Request $request)
    {
        $request->validate([
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'perPage' => ['nullable', 'integer'],
            'search' => ['nullable', 'string'],
            'gender' => ['nullable', 'in:male,female'],
        ]);
        $sortBy = $request->query('sortBy', 'created_at');
        $sortDirection = $request->query('sortDirection', 'desc');
        $perPage = $request->query('perPage', 10);
        $search = $request->query('search', '');
        $gender = $request->query('gender', '');

        $parentsQuery = Supervisor::join('users', 'supervisors.user_id', '=', 'users.id')
            ->select('supervisors.*', "users.$sortBy as sorted_column")
            ->when($search, function ($query) use ($search) {
                return $query->where(function ($subQuery) use ($search) {
                    $subQuery->where('firstname', 'like', "%$search%")
                        ->orWhere('lastname', 'like', "%$search%")
                        ->orWhere('email', 'like', "%$search%");
                });
            });

        $parentsQuery->when($gender, function ($query) use ($gender) {
            return $query->where('gender', $gender);
        });

        $parents = $parentsQuery->orderByRaw("LOWER(sorted_column) $sortDirection")
            ->with(['user'])
            ->paginate($perPage);

        return $parents;
    }
    public function show($id)
    {
        $parent = Supervisor::with(['students.user'])->findOrFail($id);

        return $parent;
    }

    public function add_student(Request $request)
    {
        $request->validate([
            'firstname' => ['required', 'string', 'max:255'],
            'lastname' => ['required', 'string', 'max:255'],
            'address' => ['required', 'string', 'max:255'],
            'birthdate' => ['required', 'string', 'max:255'],
            'birthplace' => ['required', 'string', 'max:255'],
            'phone_numbers' => ['array'],
            'phone_numbers.*' => ['string'],
            'gender' => ['required', 'in:male,female'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users'],
        ]);

        return DB::transaction(function () use ($request) {
            $user = User::create([
                'email' => $request->email,
                'firstname' => $request->firstname,
                'lastname' => $request->lastname,
                'address' => $request->address,
                'birthplace' => $request->birthplace,
                'birthdate' => $request->birthdate,
                'role' => "student",
                'gender' => $request->gender,
            ]);
            $user->student()->save(new Student());

            $user->phone_numbers()->delete();
            $user->phone_numbers()->createMany(
                collect($request->phone_numbers ?? [])
                    ->map(fn($phone) => ['value' => $phone])
                    ->toArray()
            );

            $password = Str::upper(Str::random(6));
            $user->update(['password' => Hash::make($password)]);

            $content = Storage::get('default-profile-picture.jpeg');
            if ($content !== null) {
                $bytes = random_bytes(ceil(64 / 2));
                $hex = bin2hex($bytes);
                $file_name = substr($hex, 0, 64);
                $file_url = '/avatars/' . $file_name . '.jpeg';
                Storage::put($file_url, $content);
                $user->profile_picture()->updateOrCreate(['url' => $file_url]);
            }

            try {
                $mailData = [
                    'url' => env('APP_URL') . '/api/email/verify?id=' . $user->id . '&code=' . $user->password,
                    'firstname' => $request->firstname,
                    'lastname' => $request->lastname,
                    'birthplace' => $request->birthplace,
                    'birthdate' => $request->birthdate,
                    'email' => $user->email,
                    'code' => $password,
                    'gender' => $request->gender,
                ];
                $user->save();
                Mail::to($user)->queue(new WelcomeEmail($mailData));
            } catch (\Throwable $th) {
            }


            return response()->json(200);
        });
    }

    public function students()
    {
        $user = User::find(Auth::user()->id);
        $supervisor = $user->supervisor;
        $students = $supervisor->students;
        foreach ($students as $key => $value) {
            # code...
            $students[$key] = $value->user;
        }

        return $students;
    }
}
