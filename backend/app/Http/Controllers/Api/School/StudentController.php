<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\School\StudentGroupAddRequest;
use App\Models\Checkout;
use App\Models\Group;
use App\Models\Level;
use App\Models\Student;
use App\Models\Transaction;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StudentController extends Controller
{
    use ValidatesSorting;

    public function index(Request $request)
    {
        $request->validate([
            'perPage' => ['nullable', 'integer', 'min:1'],
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'search' => ['nullable', 'string'],
            'level_id' => ['nullable'],
            'gender' => ['nullable', 'string', 'in:male,female'],
        ]);
        $perPage = $request->query('perPage', 10);
        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['firstname', 'lastname', 'email', 'gender', 'address', 'birthplace', 'birthdate', 'created_at', 'updated_at']
        );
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
                        $subQuery->whereRaw('LOWER(users.firstname) LIKE ?', ["%$search%"])
                            ->orWhereRaw('LOWER(users.lastname) LIKE ?', ["%$search%"])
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

    public function show(Request $request, $id)
    {
        $includes = array_filter(array_map('trim', explode(',', (string) $request->query('include', ''))));

        $relations = in_array('full', $includes, true)
            ? [
                'level',
                'user',
                'user.receipts.employee',
                'groups.teacher.user',
                'groups.level',
                'checkouts.group',
                'fee_inscription',
                'tickets.dawarat',
                'mark_sheets.marks',
                'supervisor.user',
            ]
            : ['level', 'user', 'user.receipts.employee', 'groups.teacher.user'];

        $student = Student::with($relations)->findOrFail($id);
        return $student;
    }

    public function student_group_add(StudentGroupAddRequest $request, $student_id)
    {
        $groups = $request->validated('groups');

        return DB::transaction(function () use ($groups, $student_id) {
            $student = Student::with('user.wallet')->findOrFail($student_id);

            foreach ($groups as $group) {
                $group = (object) $group;
                $discount = $group->discount ?? 0;

                $checkout = Checkout::create([
                    'price' => $group->price_per_month / $group->nb_session * $group->rest_session,
                    'discount' => $discount,
                    'month' => $group->current_month,
                    'teacher_percentage' => $group->percentage,
                    'nb_session' => $group->rest_session,
                ]);
                $student->groups()->attach([$group->id => [
                    'first_session' => $group->current_nb_session,
                    'first_month' => $group->current_month,
                    'debt' => ($checkout->price - $checkout->discount),
                ]]);
                $amount = (-$checkout->price + $checkout->discount);
                $user = $student->user;
                $user->wallet->balance += $amount;
                $user->wallet->save();

                $user->transactions()->save(new Transaction([
                    "amount" => $amount,
                ]));
                $student->checkouts()->save($checkout);
                $groupModel = Group::findOrFail($group->id);
                $groupModel->checkouts()->save($checkout);
            }

            return response()->json(200);
        });
    }

    public function student_group_remove(Request $request, $student_id, $group_id)
    {
        return DB::transaction(function () use ($student_id, $group_id) {
            $student = Student::findOrFail($student_id);
            $group = Group::findOrFail($group_id);

            $checkoutToRemove = Checkout::where('student_id', $student_id)
                ->where('group_id', $group->id)
                ->where('status', 'pending')
                ->where('paid_price', 0)
                ->first();

            if ($checkoutToRemove) {
                $amount = ($checkoutToRemove->price - $checkoutToRemove->discount);
                $user = $student->user;
                $user->wallet->balance += $amount;
                $user->wallet->save();

                $user->transactions()->save(new Transaction([
                    "amount" => $amount,
                ]));
                $checkoutToRemove->delete();
            }

            $existingGroup = $student->groups()->where('group_id', $group_id)->first();
            $currentDebt = $existingGroup?->pivot?->debt ?? 0;

            $student->groups()->syncWithoutDetaching([$group->id => [
                'last_session' => $group->current_nb_session,
                'last_month' => $group->current_month,
                'status' => 'stopped',
                'debt' => $checkoutToRemove
                    ? $currentDebt + $checkoutToRemove->price - $checkoutToRemove->discount
                    : $currentDebt,
            ]]);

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
        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['title', 'status', 'date', 'price', 'row', 'seat', 'location', 'discount', 'created_at', 'updated_at']
        );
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
            ->whereNotIn('id', $student->groups->modelKeys())
            ->whereNot('type', 'dawarat')
            ->with("level", "teacher.user", 'students')
            ->get();
        foreach ($groups as $group) {
            $group['price'] = $group->price_per_month / $group->nb_session * $group->rest_session;
        }
        return response()->json($groups, 200);
    }

    public function student_checkouts(Request $request, $id)
    {
        $rawCheckouts = Checkout::query()
            ->with(['group.teacher.user'])
            ->when($id, function ($q) use ($id, $request) {
                $q->where('student_id', 'like', "%$id%")
                    ->where('group_id', 'like', "%$request->group_id%");
            })
            ->get();

        $studentIds = $rawCheckouts->pluck('student_id')->filter()->unique()->values();
        $groupIds = $rawCheckouts->pluck('group_id')->filter()->unique()->values();

        $groupStudents = ($studentIds->isNotEmpty() && $groupIds->isNotEmpty())
            ? DB::table('group_student')
                ->whereIn('student_id', $studentIds)
                ->whereIn('group_id', $groupIds)
                ->get()
                ->keyBy(fn ($row) => $row->student_id . '|' . $row->group_id)
            : collect();

        $checkouts = $rawCheckouts
            ->map(function ($checkout) use ($groupStudents) {
                $groupStudent = $groupStudents->get($checkout->student_id . '|' . $checkout->group_id);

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
                    $checkout->balance = round($balance, 2);
                } else {
                    $checkout->balance = 0;
                }

                return $checkout;
            })
            ->sortBy('balance')
            ->values();

        return response()->json($checkouts, 200);
    }

    public function student_mark_sheets(Request $request, $id)
    {
        $student = Student::findOrFail($id);
        $mark_sheets = $student->mark_sheets()->with(['marks'])->where('level_id', 'like', '%' . $request->level_id . '%')->where('year', 'like', '%' . $request->year . '%')->where('season', 'like', '%' . $request->season . '%')->get();

        return response()->json($mark_sheets, 200);
    }
}
