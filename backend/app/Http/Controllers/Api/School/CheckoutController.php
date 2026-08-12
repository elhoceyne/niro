<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Controller;
use App\Models\Checkout;
use App\Models\Group;
use App\Models\Receipt;
use App\Models\ReceiptService;
use App\Models\Student;
use App\Models\Transaction;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CheckoutController extends Controller
{


    public function index(Request $request)
    {

        $request->validate([
            'group_id' => ['nullable', 'string'],
            'student_id' => ['nullable', 'string'],
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'search' => ['nullable', 'string'],
            'start_date' => ['nullable', 'string'],
            'end_date' => ['nullable', 'string'],
        ]);
        $sortBy = $request->query('sortBy', 'created_at');
        $sortDirection = $request->query('sortDirection', 'desc');
        $search = $request->query('search', "");
        $groupId = $request->query('group_id');
        $studentId = $request->query('student_id');
        $start_date = $request->query('start_date');
        $end_date = $request->query('end_date');
        $type = $request->query('type');

        $query = Checkout::query()
            ->with(['group.teacher.user', 'student.user'])
            ->when($groupId, function ($q) use ($groupId) {
                return $q->where('group_id', 'like', "%$groupId%");
            })
            ->when($studentId, function ($q) use ($studentId) {
                return $q->where('student_id', 'like', "%$studentId%");
            })
            ->where(function ($q) use ($search) {
                $q->orWhereHas('group.teacher.user', function ($q) use ($search) {
                    $q->where('firstname', 'like', "%$search%")
                      ->orWhere('lastname', 'like', "%$search%");
                })
                    ->orWhereHas('student.user', function ($q) use ($search) {
                        $q->where('firstname', 'like', "%$search%")
                          ->orWhere('lastname', 'like', "%$search%");
                    })
                    ->orWhereHas('group', function ($q) use ($search) {
                        $q->where('module', 'like', "%$search%");
                    });
            });

        if ($start_date && $end_date) {
            $query = $query->whereBetween('date', [$start_date, $end_date]);
        } elseif ($start_date) {
            $query = $query->where('date', '>=', $start_date);
        } elseif ($end_date) {
            $query = $query->where('date', '<=', $end_date);
        }

        if ($type === "day") {
            $query = $query->whereDate('date', Carbon::now());
        } elseif ($type === "month") {
            $query = $query->whereMonth('date', Carbon::now()->month);
        } elseif ($type === "year") {
            $query = $query->whereYear('date', Carbon::now()->year);
        }

        $query = $query->orderBy($sortBy, $sortDirection);

        $checkouts = $query->get();

        return response()->json($checkouts, 200);
    }

    public function show($id)
    {
        $checkout = Checkout::with(["student.user", "group.teacher.user"])->findOrFail($id);
        return response()->json($checkout, 200);
    }

    public function pay_debt(Request $request)
    {
        $request->validate([
            'checkouts' => ['required', 'array', 'min:1'],
            'checkouts.*.id' => ['required', 'uuid', 'distinct'],
            'checkouts.*.paid_price' => ['required', 'numeric', 'gt:0'],
            'checkouts.*.discount' => ['nullable', 'numeric', 'min:0'],
        ]);

        return DB::transaction(function () use ($request) {
            $employee = User::findOrFail($request->user['id']);
            $total = 0;
            $receipt = new Receipt([
                'total' => 0,
                'type' => 'debt',
                'employee_id' => $employee->id,
            ]);
            $studentUserId = null;

            foreach ($request->checkouts as $payment) {
                $checkout = Checkout::with(['group.teacher.user.wallet', 'student.user.wallet'])
                    ->lockForUpdate()
                    ->findOrFail($payment['id']);
                $group = $checkout->group;
                $student = $checkout->student;
                $teacher = $group->teacher;
                $admin = User::where('role', 'admin')->with('wallet')->firstOrFail();

                if (!$group || !$student || !$teacher || !$teacher->user || !$teacher->user->wallet || !$student->user->wallet || !$admin->wallet) {
                    abort(422, 'A checkout must have a group, student, teacher, and wallets before it can be paid.');
                }

                $discount = array_key_exists('discount', $payment) ? (float) $payment['discount'] : (float) $checkout->discount;
                if ($discount > $checkout->price) {
                    abort(422, 'The discount cannot exceed the checkout price.');
                }
                $remaining = (float) $checkout->price - $discount - (float) $checkout->paid_price;
                $paidPrice = (float) $payment['paid_price'];
                if ($remaining <= 0 || $paidPrice > $remaining) {
                    abort(422, 'The payment amount exceeds the checkout balance.');
                }

                $studentInGroup = $group->students()->whereKey($student->id)->firstOrFail();
                if ($studentUserId !== null && $studentUserId !== $student->user->id) {
                    abort(422, 'A payment receipt can only contain checkouts for one student.');
                }
                $wasPaid = $checkout->status === 'paid';
                $checkout->discount = $discount;
                $checkout->paid_price += $paidPrice;
                $checkout->pay_date = Carbon::now();
                $checkout->status = $checkout->paid_price >= ($checkout->price - $checkout->discount) ? 'paid' : 'paying';
                $checkout->save();

                if (!$wasPaid && $checkout->status === 'paid') {
                    $group->students()->updateExistingPivot($student->id, [
                        'nb_session' => $studentInGroup->pivot->nb_session + $checkout->nb_session,
                    ]);
                }
                $group->students()->updateExistingPivot($student->id, [
                    'debt' => max(0, $studentInGroup->pivot->debt - $paidPrice),
                ]);

                $receipt->save();
                $receipt->services()->create([
                        'text' => $group->name . ' ' . $group->type . ' ' . $teacher->user->firstname . ' ' . $teacher->user->lastname . ' ' . $group->level->year . ' ' . $group->level->education . ' ' . $group->level->specialty,
                        'price' => $paidPrice,
                    ]);

                $teacherAmount = $paidPrice * $checkout->teacher_percentage / 100;
                $adminAmount = $paidPrice - $teacherAmount;
                $teacher->user->wallet->increment('balance', $teacherAmount);
                $teacher->user->transactions()->create(['amount' => $teacherAmount]);
                $admin->wallet->increment('balance', $adminAmount);
                $admin->transactions()->create(['amount' => $adminAmount]);
                $student->user->wallet->increment('balance', $paidPrice);
                $student->user->transactions()->create(['amount' => $paidPrice]);
                $total += $paidPrice;
                $studentUserId ??= $student->user->id;
            }

            $receipt->update(['total' => $total, 'user_id' => $studentUserId]);
            return response()->json($receipt->load(['user', 'employee', 'services']), 200);
        });
    }


    public function pay_by_sessions(Request $request, $student_id)
    {
        // Validate the incoming request
        $request->validate([
            'groups' => ['array'],
        ]);

        return DB::transaction(function () use ($request, $student_id) {
            // Initialize variables
            $user = User::findOrFail($request->user["id"]);
            $total = 0;
            $hasPayment = false;

            $student = Student::findOrFail($student_id);
            // Create a new receipt
            $receipt = new Receipt([
                "total" => $total,
                "type" => "sessions",
                'employee_id' => $user->id,
                'user_id' => $student->user->id,
            ]);

            // Process each group
            foreach ($request->groups as $groupData) {
                $paid_price = $groupData['paid_price'];
                $nb_paid_session = $groupData['nb_paid_session'];
                $group = Group::findOrFail($groupData['id']);

                // Check if the student has no remaining debt for the group
                $pivot = $student->groups()->where('group_id', $group->id)->first()->pivot;
                if ($nb_paid_session > 0) {
                    $hasPayment = true;
                    // Update the receipt and total
                    $total += $paid_price;
                    $receipt->services()->save(ReceiptService::create([
                        'text' => $group->name . ' ' . $group->type . ' ' . $group->teacher->user->lastname . ' ' . $group->teacher->user->firstname . ' ' . $group->level->year . ' ' . $group->level->education . ' ' . $group->level->specialty,
                        'price' => $paid_price,
                        'qte' => $nb_paid_session,
                        'receipt_id' => $receipt->id,
                    ]));

                    // Update student's group pivot table
                    $student->groups()->updateExistingPivot($group->id, [
                        'nb_paid_session' => $pivot->nb_paid_session + $nb_paid_session,
                    ]);
                }
            }

            // Finalize receipt and send notifications if any payments were made
            if ($hasPayment) {
                $receipt->total = $total;
                $receipt->save();
                $receipt->load('user', 'services'); // Load related user and services

                // Return the receipt as JSON response
                return response()->json($receipt, 200);
            }

            // Return a response indicating no payments were made
            return response()->json(['message' => 'No sessions payments were made'], 200);
        });
    }


    public function update(Request $request, $id)
    {

        $request->validate([
            'status' => ['required', 'string'],
            'discount' => ['required', 'string'],
            'price' => ['required', 'string'],
            'pay_date' => ['required', 'string'],
            'teacher_percentage' => ['required', 'string'],
            'notes' => ['required', 'string'],
        ]);
        return DB::transaction(function () use ($request, $id) {
            $checkout = Checkout::findOrFail($id);
            $checkout->update([
                'status' => $request->status,
                'discount' => $request->discount,
                'price' => $request->price,
                'pay_date' => $request->pay_date,
                'teacher_percentage' => $request->teacher_percentage,
                'notes' => $request->notes,
            ]);

            return response()->json(200);
        });
    }
}
