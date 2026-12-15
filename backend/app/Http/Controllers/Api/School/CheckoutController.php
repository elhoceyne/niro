<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\Financials\PayBySessionsRequest;
use App\Http\Requests\Financials\PayDebtRequest;
use App\Http\Requests\Financials\UpdateCheckoutRequest;
use App\Models\Checkout;
use App\Models\Group;
use App\Models\Receipt;
use App\Models\ReceiptService;
use App\Models\Student;
use App\Models\User;
use App\Services\TenantContext;
use App\Services\TransactionLedgerService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CheckoutController extends Controller
{
    use ValidatesSorting;

    public function __construct(
        protected TransactionLedgerService $ledger
    ) {
    }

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
        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['id', 'month', 'nb_session', 'status', 'price', 'discount', 'paid_price', 'pay_date', 'teacher_percentage', 'created_at', 'updated_at'],
            'created_at',
            'desc'
        );
        $search = $request->query('search', '');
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

        if ($type === 'day') {
            $query = $query->whereDate('date', Carbon::now());
        } elseif ($type === 'month') {
            $query = $query->whereMonth('date', Carbon::now()->month);
        } elseif ($type === 'year') {
            $query = $query->whereYear('date', Carbon::now()->year);
        }

        $query = $query->orderBy($sortBy, $sortDirection);

        $checkouts = $query->get();

        return response()->json($checkouts, 200);
    }

    public function show($id)
    {
        $checkout = Checkout::with(['student.user', 'group.teacher.user'])->findOrFail($id);

        return response()->json($checkout, 200);
    }

    public function pay_debt(PayDebtRequest $request)
    {
        return DB::transaction(function () use ($request) {
            $employee = auth('api')->user() ?? User::findOrFail($request->input('user.id'));
            $defaultPaymentMethod = (string) $request->input('payment_method', 'cash');
            $tenantSchoolId = app(TenantContext::class)->schoolId();
            $total = 0;
            $receipt = new Receipt([
                'total' => 0,
                'type' => 'debt',
                'employee_id' => $employee->id,
                'school_id' => $tenantSchoolId,
            ]);
            $studentUserId = null;

            foreach ($request->checkouts as $payment) {
                $checkout = Checkout::with(['group.teacher.user.wallet', 'student.user.wallet'])
                    ->lockForUpdate()
                    ->findOrFail($payment['id']);
                $group = $checkout->group;
                $student = $checkout->student;
                $teacher = $group?->teacher;
                $admin = User::where('role', 'admin')->with('wallet')->firstOrFail();

                if (! $group || ! $student || ! $teacher || ! $teacher->user || ! $student->user) {
                    abort(422, 'A checkout must have a group, student, and teacher before it can be paid.');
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

                $paymentMethod = (string) ($payment['payment_method'] ?? $defaultPaymentMethod);
                $schoolId = $checkout->school_id ?? $group->school_id ?? $tenantSchoolId ?? $student->user->school_id;

                $wasPaid = $checkout->status === 'paid';
                $checkout->discount = $discount;
                $checkout->paid_price += $paidPrice;
                $checkout->pay_date = Carbon::now();
                $checkout->payment_method = $paymentMethod;
                $checkout->status = $checkout->paid_price >= ($checkout->price - $checkout->discount) ? 'paid' : 'paying';
                $checkout->save();

                if (! $wasPaid && $checkout->status === 'paid') {
                    $group->students()->updateExistingPivot($student->id, [
                        'nb_session' => $studentInGroup->pivot->nb_session + $checkout->nb_session,
                    ]);
                }
                $group->students()->updateExistingPivot($student->id, [
                    'debt' => max(0, $studentInGroup->pivot->debt - $paidPrice),
                ]);

                if (! $receipt->school_id && $schoolId) {
                    $receipt->school_id = $schoolId;
                }
                $receipt->save();

                $teacherName = trim(($teacher?->user?->firstname ?? '') . ' ' . ($teacher?->user?->lastname ?? ''));
                $levelLabel = trim(($group->level?->year ?? '') . ' ' . ($group->level?->education ?? '') . ' ' . ($group->level?->specialty ?? ''));
                $receipt->services()->create([
                    'text' => trim($group->name . ' ' . $group->type . ' ' . $teacherName . ' ' . $levelLabel),
                    'price' => $paidPrice,
                ]);

                $teacherAmount = $paidPrice * $checkout->teacher_percentage / 100;
                $adminAmount = $paidPrice - $teacherAmount;

                if ($teacher?->user) {
                    $teacherWallet = $this->ledger->schoolWalletForUser($teacher->user, $schoolId);
                    $teacherWallet->balance = (int) $teacherWallet->balance + (int) round($teacherAmount);
                    $teacherWallet->save();
                }
                if ($admin) {
                    $adminWallet = $this->ledger->schoolWalletForUser($admin, $schoolId);
                    $adminWallet->balance = (int) $adminWallet->balance + (int) round($adminAmount);
                    $adminWallet->save();
                }
                if ($student->user) {
                    $studentWallet = $this->ledger->schoolWalletForUser($student->user, $schoolId);
                    $studentWallet->balance = (int) $studentWallet->balance + (int) round($paidPrice);
                    $studentWallet->save();
                }

                $this->ledger->record([
                    'user_id' => $student->user->id,
                    'school_id' => $schoolId,
                    'department_id' => $group->department_id,
                    'actor_id' => $employee->id,
                    'direction' => 'in',
                    'type' => 'group_checkout',
                    'payment_method' => $paymentMethod,
                    'amount' => $paidPrice,
                    'reference_type' => 'checkout',
                    'reference_id' => $checkout->id,
                    'notes' => trim(($group->name ?? 'Group') . ($teacherName ? ' — ' . $teacherName : '')),
                ]);

                $total += $paidPrice;
                $studentUserId ??= $student->user->id;
            }

            $receipt->update(['total' => $total, 'user_id' => $studentUserId]);

            return response()->json($receipt->load(['user', 'employee', 'services']), 200);
        });
    }

    public function pay_by_sessions(PayBySessionsRequest $request, $student_id)
    {
        return DB::transaction(function () use ($request, $student_id) {
            $user = auth('api')->user() ?? User::findOrFail($request->input('user.id'));
            $paymentMethod = (string) $request->input('payment_method', 'cash');
            $tenantSchoolId = app(TenantContext::class)->schoolId();
            $total = 0;
            $hasPayment = false;

            $student = Student::with('user')->findOrFail($student_id);
            $receipt = new Receipt([
                'total' => $total,
                'type' => 'sessions',
                'employee_id' => $user->id,
                'user_id' => $student->user->id,
                'school_id' => $tenantSchoolId ?? $student->user?->school_id,
            ]);

            foreach ($request->groups as $groupData) {
                $paid_price = (float) $groupData['paid_price'];
                $nb_paid_session = (int) $groupData['nb_paid_session'];
                $group = Group::findOrFail($groupData['id']);

                $studentGroup = $student->groups()->where('group_id', $group->id)->first();
                if (! $studentGroup) {
                    abort(422, 'Student is not enrolled in this group.');
                }
                $pivot = $studentGroup->pivot;
                if ($nb_paid_session > 0) {
                    $hasPayment = true;
                    $schoolId = $group->school_id ?? $tenantSchoolId ?? $student->user?->school_id;
                    if (! $receipt->exists) {
                        $receipt->school_id = $schoolId;
                        $receipt->save();
                    }

                    $total += $paid_price;
                    $teacherName = trim(($group->teacher?->user?->lastname ?? '') . ' ' . ($group->teacher?->user?->firstname ?? ''));
                    $levelLabel = trim(($group->level?->year ?? '') . ' ' . ($group->level?->education ?? '') . ' ' . ($group->level?->specialty ?? ''));
                    $receipt->services()->save(ReceiptService::create([
                        'text' => trim($group->name . ' ' . $group->type . ' ' . $teacherName . ' ' . $levelLabel),
                        'price' => $paid_price,
                        'qte' => $nb_paid_session,
                        'receipt_id' => $receipt->id,
                    ]));

                    $student->groups()->updateExistingPivot($group->id, [
                        'nb_paid_session' => $pivot->nb_paid_session + $nb_paid_session,
                    ]);

                    if ($paid_price > 0) {
                        $this->ledger->record([
                            'user_id' => $student->user?->id ?? $user->id,
                            'school_id' => $schoolId,
                            'department_id' => $group->department_id,
                            'actor_id' => $user->id,
                            'direction' => 'in',
                            'type' => 'session_payment',
                            'payment_method' => $paymentMethod,
                            'amount' => $paid_price,
                            'reference_type' => 'group',
                            'reference_id' => $group->id,
                            'notes' => trim(($group->name ?? 'Group') . ' — ' . $nb_paid_session . ' session(s)'),
                        ]);
                    }
                }
            }

            if ($hasPayment) {
                $receipt->total = $total;
                $receipt->save();
                $receipt->load('user', 'services');

                return response()->json($receipt, 200);
            }

            return response()->json(['message' => 'No sessions payments were made'], 200);
        });
    }

    public function update(UpdateCheckoutRequest $request, $id)
    {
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
