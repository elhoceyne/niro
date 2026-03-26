<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Controller;
use App\Models\Checkout;
use App\Models\Group;
use App\Models\Level;
use App\Models\Student;
use App\Models\Transaction;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

use Illuminate\Support\Facades\DB;

class StudentController extends Controller
{

    public function index(Request $request)
    {
        $request->validate([
            'perPage' => ['nullable', 'integer', 'min:1'],
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string', 'in:asc,desc'],
            'search' => ['nullable', 'string'],
            'level_id' => ['nullable',],
            'gender' => ['nullable', 'string', 'in:male,female'],
        ]);
        $perPage = $request->query('perPage', 10);
        $sortBy = $request->query('sortBy', 'created_at');
        $sortDirection = $request->query('sortDirection', 'desc');
        $search = $request->query('search', "");
        $levelId = $request->query('level_id');
        $gender = $request->query('gender', '');

        $query = Student::query();
        $level = Level::find($levelId);
        if ($level) {
            $query = $level->students();
        }

        $students = $query->join('users', 'students.user_id', '=', 'users.id')
            ->select('students.*', "users.$sortBy as sorted_column")
            ->where(function ($query) use ($gender, $search) {
                $query->where('users.gender', 'like', "%$gender%")
                    ->where(function ($subQuery) use ($search) {
                        $subQuery->whereRaw('LOWER(users.name) LIKE ?', ["%$search%"])
                            ->orWhereRaw('LOWER(users.email) LIKE ?', ["%$search%"]);
                    });
            })
            ->orderByRaw("LOWER(sorted_column) $sortDirection")
            ->with(['level', 'user', 'fee_inscription'])
            ->when($perPage !== 'all', function ($query) use ($perPage) {
                return $query->paginate($perPage);
            }, function ($query) {
                return $query->get();
            });



        return $students;
    }

    public function show($id)
    {
        $student = Student::with(['level', 'user', 'user.receipts.employee', 'groups.teacher.user'])->findOrFail($id);
        return $student;
    }
    public function student_group_add(Request $request, $student_id)
    {
        $request->validate([
            'groups' => ['required', 'array'],
        ]);
        return DB::transaction(function () use ($request, $student_id) {
            $student = Student::findOrFail($student_id);
            $groups = $request->groups;

            foreach ($groups as $group) {
                $group = (object) $group;

                $checkout = Checkout::create([
                    'price' => $group->price_per_month / $group->nb_session * $group->rest_session,
                    'discount' => $group->discount,
                    'month' => $group->current_month,
                    'teacher_percentage' => $group->percentage,
                    'nb_session' => $group->rest_session,
                ]);
                $student->groups()->attach([$group->id => [
                    'first_session' => $group->current_nb_session,
                    'first_month' => $group->current_month,
                    'debt' => ($checkout->price - $checkout->discount),
                ]]);
                $amount =  (-$checkout->price + $checkout->discount);
                $user = $student->user;
                $user->wallet->balance += $amount;
                $user->wallet->save();

                $user->transactions()->save(new Transaction([
                    "amount" => $amount,
                ]));
                $student->checkouts()->save($checkout);
                $group = Group::findOrFail($group->id);
                $group->checkouts()->save($checkout);
                $response = Http::withHeaders(['decode_content' => false, 'Accept' => 'application/json',])
                    ->post(env('AUTH_API') . '/api/notifications', [
                        'client_id' => env('CLIENT_ID'),
                        'client_secret' => env('CLIENT_SECRET'),
                        'type' => "info",
                        'title' => "new group members",
                        'content' => "new student has been added",
                        'displayed' => false,
                        'id' => $group->teacher->user->id,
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

            return response()->json(200);
        });
    }
    public function student_group_remove(Request $request, $student_id, $group_id)
    {
        return DB::transaction(function () use ($student_id, $group_id, $request) {
            $student = Student::findOrFail($student_id);
            $group = Group::findOrFail($group_id);

            $rest_session = $group->nb_session - $group->current_nb_session + 1;


            $checkoutToRemove = Checkout::where('student_id', $student_id)
                ->where('group_id', $group->id)
                ->where('status', 'pending')
                ->where('paid_price', 0)
                ->first();

            if ($checkoutToRemove) {
                $amount =  ($checkoutToRemove->price - $checkoutToRemove->discount);
                $user = $student->user;
                $user->wallet->balance += $amount;
                $user->wallet->save();

                $user->transactions()->save(new Transaction([
                    "amount" => $amount,
                ]));
                $checkoutToRemove->delete();
            }

            $student->groups()->syncWithoutDetaching([$group->id => [
                'last_session' => $group->current_nb_session,
                'last_month' => $group->current_month,
                'status' => 'stopped',
                'debt' => $checkoutToRemove ? $student->groups()->where('group_id', $group_id)->pivot->debt + $checkoutToRemove->price - $checkoutToRemove->discount : $student->groups()->where('group_id', $group_id)->pivot->debt,

            ]]);

            $response = Http::withHeaders(['decode_content' => false, 'Accept' => 'application/json',])
                ->post(env('AUTH_API') . '/api/notifications', [
                    'client_id' => env('CLIENT_ID'),
                    'client_secret' => env('CLIENT_SECRET'),
                    'type' => "warning",
                    'title' => "group members",
                    'content' => "A student has been removed",
                    'displayed' => false,
                    'id' => $group->teacher->user->id,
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
            return response()->json(200);
        });
    }
    public function student_group($id)
    {
        $student = Student::findOrFail($id);
        $groups = $student->groups()->with(["teacher.user", "level"])->get();

        return response()->json($groups, 200);
    }
    public function student_tickets(Request $request, $id)
    {
        $search = $request->input('search', '');
        $sortBy = $request->query('sortBy', 'created_at');
        $sortDirection = $request->query('sortDirection', 'desc');
        $student = Student::findOrFail($id);
        $groups = $student->tickets()->with(['dawarat.teacher.user', 'dawarat.level', 'student.user'])->when($search, function ($query) use ($search) {
            return $query->where(function ($subQuery) use ($search) {
                $subQuery->where('title', 'like', "%$search%")
                    ->orWhere('status', 'like', "%$search%");
            });
        })->orderBy($sortBy, $sortDirection)->get();
        return response()->json($groups, 200);
    }
    public function group_notin_student($id)
    {
        $student = Student::findOrFail($id);
        $level = $student->level;

        $groups = $level->groups()
            ->whereNotIn('id',  $student->groups->modelKeys())
            ->whereNot('type', 'dawarat')
            ->with("level", "teacher.user", 'students')
            ->get();
        foreach ($groups as $group) {
            # code...
            $group['price'] = $group->price_per_month / $group->nb_session * $group->rest_session;
        }
        return response()->json($groups, 200);
    }

    public  function student_checkouts(Request $request, $id)
    {
        $checkouts = Checkout::query()
            ->with(['group.teacher.user'])
            ->when($id, function ($q) use ($id, $request) {
                // Filter by student_id and group_id if $id is provided
                $q->where('student_id', 'like', "%$id%")
                    ->where('group_id', 'like', "%$request->group_id%");
            })
            ->get()
            ->map(function ($checkout) {
                // Fetch related data from the group_student table
                $groupStudent = DB::table('group_student')
                    ->where('student_id', $checkout->student_id)
                    ->where('group_id', $checkout->group_id)
                    ->first();

                // Attach the fetched group_student data to the checkout object
                $checkout->group_student = $groupStudent;

                // Calculate the balance if group_student and group data are available
                if ($groupStudent && $checkout->group) {
                    $nbSessions = $groupStudent->nb_session ?? 0;
                    $pricePerMonth = $checkout->group->price_per_month ?? 0;
                    $discount = $checkout->discount ?? 0;
                    $totalSessions = $checkout->group->nb_session ?? 1;

                    // Calculate the balance using the provided formula
                    $balance = ($nbSessions * ($pricePerMonth - $discount)) / $totalSessions;
                    $checkout->balance = round($balance, 2); // Round balance to 2 decimal places
                } else {
                    $checkout->balance = 0; // Set balance to 0 if data is missing
                }

                return $checkout;
            })
            ->sortBy('balance')
            ->values();
        // Return the response with the checkouts including the calculated balance
        return response()->json($checkouts, 200);
    }

    public function student_mark_sheets(Request $request, $id)
    {
        $student = Student::findOrFail($id);
        $mark_sheets = $student->mark_sheets()->with(['marks'])->where('level_id', 'like', '%' . $request->level_id . '%')->where('year', 'like', '%' . $request->year . '%')->where('season', 'like', '%' . $request->season . '%')->get();

        return response()->json($mark_sheets, 200);
    }
}
