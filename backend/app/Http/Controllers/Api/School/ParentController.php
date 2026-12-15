<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\School\AddParentStudentRequest;
use App\Mail\WelcomeEmail;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ParentController extends Controller
{
    use ValidatesSorting;

    public function index(Request $request)
    {
        $request->validate([
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'perPage' => ['nullable', 'integer'],
            'search' => ['nullable', 'string'],
            'gender' => ['nullable', 'in:male,female'],
        ]);
        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['firstname', 'lastname', 'email', 'gender', 'address', 'birthplace', 'birthdate', 'created_at', 'updated_at']
        );
        $perPage = $request->query('perPage', 10);
        $search = $request->query('search', '');
        $gender = $request->query('gender', '');

        $schoolScopeId = app(TenantContext::class)->schoolId()
            ?? ($request->user()?->role !== 'admin' ? $request->user()?->school_id : null);

        $parentsQuery = Supervisor::join('users', 'supervisors.user_id', '=', 'users.id')
            ->select('supervisors.*', "users.$sortBy as sorted_column")
            ->when($schoolScopeId, function ($q) use ($schoolScopeId) {
                $q->where(function ($sub) use ($schoolScopeId) {
                    $sub->where('users.school_id', $schoolScopeId)
                        ->orWhereExists(function ($pivot) use ($schoolScopeId) {
                            $pivot->selectRaw('1')
                                ->from('school_user')
                                ->whereColumn('school_user.user_id', 'users.id')
                                ->where('school_user.school_id', $schoolScopeId);
                        });
                });
            })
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
        $parent = Supervisor::with(['user', 'students.user'])->findOrFail($id);

        return $parent;
    }

    public function add_student(AddParentStudentRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($request, $validated) {
            $authUser = auth('api')->user() ?? $request->user();
            $activeSchoolId = app(TenantContext::class)->schoolId() ?? $authUser?->school_id;
            $activeDepartmentId = app(TenantContext::class)->departmentId();
            $normalizedEmail = strtolower(trim((string) $validated['email']));
            $user = User::whereRaw('LOWER(email) = ?', [$normalizedEmail])->first();

            if ($user) {
                if ($activeSchoolId) {
                    $user->schools()->syncWithoutDetaching([
                        $activeSchoolId => [
                            'department_id' => $activeDepartmentId,
                            'role' => 'student',
                            'is_default' => false,
                        ],
                    ]);
                }
                if (! $user->student) {
                    $user->student()->save(new Student());
                }
                return response()->json(200);
            }

            $password = Str::upper(Str::random(6));
            $user = User::create([
                'email' => $validated['email'],
                'firstname' => $validated['firstname'],
                'lastname' => $validated['lastname'],
                'address' => $validated['address'],
                'birthplace' => $validated['birthplace'],
                'birthdate' => $validated['birthdate'],
                'role' => "student",
                'gender' => $validated['gender'],
                'school_id' => $activeSchoolId,
                'department_id' => $activeDepartmentId,
                'password' => Hash::make($password),
            ]);
            if ($activeSchoolId) {
                $user->schools()->syncWithoutDetaching([
                    $activeSchoolId => [
                        'department_id' => $activeDepartmentId,
                        'role' => 'student',
                        'is_default' => true,
                    ],
                ]);
            }
            $user->student()->save(new Student());

            $user->phone_numbers()->delete();
            $user->phone_numbers()->createMany(
                collect($validated['phone_numbers'] ?? [])
                    ->map(fn ($phone) => ['value' => $phone])
                    ->toArray()
            );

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
                    'firstname' => $validated['firstname'],
                    'lastname' => $validated['lastname'],
                    'birthplace' => $validated['birthplace'],
                    'birthdate' => $validated['birthdate'],
                    'email' => $user->email,
                    'code' => $password,
                    'gender' => $validated['gender'],
                ];
                $user->save();
                Mail::to($user)->queue(new WelcomeEmail($mailData));
            } catch (\Throwable $th) {
            }

            return response()->json(200);
        });
    }

    public function students($id = null)
    {
        $supervisor = $id
            ? (Supervisor::with('students.user')->find($id)
                ?? Supervisor::with('students.user')->where('user_id', $id)->first())
            : auth('api')->user()?->supervisor()->with('students.user')->first();

        if (!$supervisor) {
            abort(404, 'Parent not found.');
        }

        return response()->json($supervisor->students->pluck('user')->filter()->values(), 200);
    }
}
