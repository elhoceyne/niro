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
use App\Models\Wallet;
use App\Services\PayoutService;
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
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date'],
            'type' => ['nullable', 'string'],
        ]);
        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['id', 'date', 'month', 'nb_session', 'status', 'price', 'discount', 'paid_price', 'pay_date', 'teacher_percentage', 'created_at', 'updated_at'],
            'created_at',
            'desc'
        );
        if ($sortBy === 'date') {
            $sortBy = 'created_at';
        }
        $search = trim((string) $request->query('search', ''));
        $groupId = trim((string) $request->query('group_id', ''));
        $studentId = trim((string) $request->query('student_id', ''));
        $start_date = $request->query('start_date');
        $end_date = $request->query('end_date');
        $type = $request->query('type');

        $query = Checkout::query()
            ->with(['group.teacher.user', 'student.user'])
            ->when($groupId !== '', fn ($q) => $q->where('group_id', $groupId))
            ->when($studentId !== '', fn ($q) => $q->where('student_id', $studentId))
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->whereHas('group.teacher.user', function ($uq) use ($search) {
                        $uq->where('firstname', 'like', "%$search%")
                            ->orWhere('lastname', 'like', "%$search%");
                    })
                        ->orWhereHas('student.user', function ($uq) use ($search) {
                            $uq->where('firstname', 'like', "%$search%")
                                ->orWhere('lastname', 'like', "%$search%");
                        })
                        ->orWhereHas('group', function ($gq) use ($search) {
                            $gq->where('module', 'like', "%$search%")
                                ->orWhere('name', 'like', "%$search%");
                        });
                });
            });

        if ($start_date && $end_date) {
            $from = Carbon::parse($start_date)->startOfDay()->toDateTimeString();
            $to = Carbon::parse($end_date)->endOfDay()->toDateTimeString();
            $query->whereRaw('COALESCE(pay_date, created_at) BETWEEN ? AND ?', [$from, $to]);
        } elseif ($start_date) {
            $from = Carbon::parse($start_date)->startOfDay()->toDateTimeString();
            $query->whereRaw('COALESCE(pay_date, created_at) >= ?', [$from]);
        } elseif ($end_date) {
            $to = Carbon::parse($end_date)->endOfDay()->toDateTimeString();
            $query->whereRaw('COALESCE(pay_date, created_at) <= ?', [$to]);
        }

        $now = Carbon::now();
        if ($type === 'day') {
            $query->whereRaw('COALESCE(pay_date, created_at) BETWEEN ? AND ?', [
                $now->copy()->startOfDay()->toDateTimeString(),
                $now->copy()->endOfDay()->toDateTimeString(),
            ]);
        } elseif ($type === 'month') {
            $query->whereRaw('COALESCE(pay_date, created_at) BETWEEN ? AND ?', [
                $now->copy()->startOfMonth()->toDateTimeString(),
                $now->copy()->endOfMonth()->toDateTimeString(),
            ]);
        } elseif ($type === 'year') {
            $query->whereRaw('COALESCE(pay_date, created_at) BETWEEN ? AND ?', [
                $now->copy()->startOfYear()->toDateTimeString(),
                $now->copy()->endOfYear()->toDateTimeString(),
            ]);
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
                $oldDiscount = (float) $checkout->discount;
                if ($discount > $checkout->price) {
                    abort(422, 'The discount cannot exceed the checkout price.');
                }
                $exclusionStatus = (string) ($payment['exclusion_status'] ?? $checkout->exclusion_status ?? 'none');
                $discountBearer = array_key_exists('discount_bearer', $payment) ? $payment['discount_bearer'] : $checkout->discount_bearer;
                $discountReason = array_key_exists('discount_reason', $payment) ? $payment['discount_reason'] : $checkout->discount_reason;

                if ($exclusionStatus !== 'none' && $discount <= 0 && (float) $checkout->price > (float) $checkout->paid_price) {
                    $discount = round(max(0, (float) $checkout->price - (float) $checkout->paid_price), 2);
                }

                $remaining = max(0, round((float) $checkout->price - $discount - (float) $checkout->paid_price, 2));
                $paidPrice = round((float) $payment['paid_price'], 2);
                $isZeroSettlement = $remaining == 0.0
                    && $paidPrice == 0.0
                    && ($discount > $oldDiscount || $discount > 0 || $exclusionStatus !== 'none');

                if ((! $isZeroSettlement && $remaining <= 0) || $paidPrice > $remaining) {
                    abort(422, 'The payment amount exceeds the checkout balance.');
                }

                $studentInGroup = $group->students()->whereKey($student->id)->firstOrFail();
                if ($studentUserId !== null && $studentUserId !== $student->user->id) {
                    abort(422, 'A payment receipt can only contain checkouts for one student.');
                }

                $paymentMethod = (string) ($payment['payment_method'] ?? $defaultPaymentMethod);
                $schoolId = $checkout->school_id ?? $group->school_id ?? $tenantSchoolId ?? $student->user->school_id;

                $wasPaid = $checkout->status === 'paid';
                $payoutService = app(PayoutService::class);
                $oldTeacherShare = $paidPrice > 0 && (float) $checkout->paid_price > 0
                    ? $payoutService->computeCheckoutTeacherShare($checkout, $group, $schoolId)
                    : 0.0;

                $checkout->discount = $discount;
                $checkout->discount_bearer = $discountBearer;
                $checkout->discount_reason = $discountReason;
                $checkout->exclusion_status = $exclusionStatus;
                if (array_key_exists('notes', $payment)) {
                    $checkout->notes = $payment['notes'];
                }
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
                $debtReduction = $paidPrice + max(0, $discount - $oldDiscount);
                $group->students()->updateExistingPivot($student->id, [
                    'debt' => max(0, (float) $studentInGroup->pivot->debt - $debtReduction),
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

                $newTeacherShare = $payoutService->computeCheckoutTeacherShare($checkout, $group, $schoolId);
                $teacherAmount = max(0.0, round($newTeacherShare - $oldTeacherShare, 2));
                $adminAmount = max(0.0, $paidPrice - $teacherAmount);

                if ($teacher?->user && $teacherAmount > 0) {
                    $teacherWallet = $this->ledger->schoolWalletForUser($teacher->user, $schoolId);
                    $teacherWallet->balance = (int) $teacherWallet->balance + (int) round($teacherAmount);
                    $teacherWallet->save();
                } elseif ($teacher?->user) {
                    $this->ledger->schoolWalletForUser($teacher->user, $schoolId);
                }
                if ($admin) {
                    $adminWallet = $this->ledger->schoolWalletForUser($admin, $schoolId);
                    if ($paidPrice > 0) {
                        $adminWallet->balance = (int) $adminWallet->balance + (int) round($adminAmount);
                        $adminWallet->save();
                    }
                }
                if ($student->user) {
                    $studentWallet = $this->ledger->schoolWalletForUser($student->user, $schoolId);
                    $lockedStudentWallet = Wallet::query()->lockForUpdate()->findOrFail($studentWallet->id);
                    if ($paymentMethod === 'wallet' && $paidPrice > 0) {
                        if ((int) $lockedStudentWallet->balance < (int) round($paidPrice)) {
                            abort(422, 'Insufficient student wallet balance.');
                        }
                        $lockedStudentWallet->balance = (int) $lockedStudentWallet->balance - (int) round($paidPrice);
                        $lockedStudentWallet->save();
                    } elseif ((int) $lockedStudentWallet->balance < 0 && $debtReduction > 0) {
                        $lockedStudentWallet->balance = min(0, (int) $lockedStudentWallet->balance + (int) round($debtReduction));
                        $lockedStudentWallet->save();
                    }
                }

                $this->ledger->record([
                    'user_id' => $student->user->id,
                    'school_id' => $schoolId,
                    'department_id' => $group->department_id,
                    'actor_id' => $employee->id,
                    'direction' => 'in',
                    'type' => $exclusionStatus !== 'none' && $paidPrice == 0.0 ? 'checkout_waiver' : 'group_checkout',
                    'payment_method' => $paymentMethod,
                    'amount' => $paidPrice,
                    'reference_type' => 'checkout',
                    'reference_id' => $checkout->id,
                    'notes' => trim(($group->name ?? 'Group') . ($teacherName ? ' — ' . $teacherName : '') . ($discountReason ? ' (' . $discountReason . ')' : '')),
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

    /**
     * Unified per-group payment endpoint supporting:
     * - settle_existing: settle, partially pay, or discount/exclude an existing checkout
     * - advance_periods: pre-pay 1..12 future billing periods for an enrolled group
     * - by_sessions: pay for 1..50 sessions in a specific group
     */
    public function payForGroup(Request $request)
    {
        $validated = $request->validate([
            'student_id' => ['required', 'uuid', 'exists:students,id'],
            'group_id' => ['required', 'uuid', 'exists:groups,id'],
            'mode' => ['required', 'string', 'in:settle_existing,advance_periods,by_sessions'],
            'payment_method' => ['nullable', 'string', 'in:cash,wallet,baridimob,ccp,bank_transfer,card,other'],
            'checkout_id' => ['nullable', 'uuid'],
            'amount' => ['nullable', 'numeric', 'min:0'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'discount_bearer' => ['nullable', 'string', 'in:school,teacher,both'],
            'discount_reason' => ['nullable', 'string', 'max:500'],
            'exclusion_status' => ['nullable', 'string', 'in:none,client_excluded,teacher_excluded,both_excluded'],
            'periods_count' => ['nullable', 'integer', 'min:1', 'max:12'],
            'sessions_count' => ['nullable', 'integer', 'min:1', 'max:50'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        return DB::transaction(function () use ($validated) {
            $actor = auth('api')->user();
            if (! $actor instanceof User) {
                abort(401, 'Unauthorized');
            }
            if (! in_array($actor->role, ['admin', 'owner', 'employee'], true)) {
                abort(403, 'You are not authorized to record group payments.');
            }

            $tenantSchoolId = app(TenantContext::class)->schoolId();
            $student = Student::with(['user.wallet'])->findOrFail($validated['student_id']);
            $group = Group::withoutGlobalScope('tenant')->with(['teacher.user', 'level'])->findOrFail($validated['group_id']);
            $schoolId = $group->school_id ?? $tenantSchoolId ?? $student->user?->school_id;

            if ($actor->role !== 'admin' && $schoolId && ! $actor->belongsToSchool((string) $schoolId)) {
                abort(403, 'You do not belong to this school.');
            }
            if ($tenantSchoolId && (string) $group->school_id !== (string) $tenantSchoolId) {
                abort(403, 'Group does not belong to the active school.');
            }
            if (! $student->user || ! $group->teacher || ! $group->teacher->user) {
                abort(422, 'Student and group teacher accounts are required.');
            }
            if ($schoolId && ! $student->user->belongsToSchool((string) $schoolId)) {
                abort(403, 'Student does not belong to this school.');
            }

            $enrollment = $group->students()->withoutGlobalScope('tenant')->whereKey($student->id)->first();
            $mode = (string) $validated['mode'];
            $paymentMethod = (string) ($validated['payment_method'] ?? 'cash');
            $discount = round((float) ($validated['discount'] ?? 0), 2);
            $discountBearer = $validated['discount_bearer'] ?? null;
            $discountReason = $validated['discount_reason'] ?? null;
            $exclusionStatus = (string) ($validated['exclusion_status'] ?? 'none');
            $notes = $validated['notes'] ?? null;
            $teacher = $group->teacher;
            $teacherName = trim(($teacher?->user?->firstname ?? '') . ' ' . ($teacher?->user?->lastname ?? ''));
            $levelLabel = trim(($group->level?->education ?? '') . ' ' . ($group->level?->year ?? '') . ' ' . ($group->level?->specialty ?? ''));

            if ($mode === 'settle_existing') {
                $checkoutQuery = Checkout::withoutGlobalScope('tenant')
                    ->where('school_id', $schoolId)
                    ->where('student_id', $student->id)
                    ->where('group_id', $group->id)
                    ->lockForUpdate();

                if (! empty($validated['checkout_id'])) {
                    $checkout = (clone $checkoutQuery)->whereKey($validated['checkout_id'])->firstOrFail();
                } else {
                    $checkout = (clone $checkoutQuery)
                        ->where('status', '!=', 'paid')
                        ->orderBy('month')
                        ->orderBy('created_at')
                        ->first();
                }

                if (! $checkout) {
                    abort(422, 'No pending checkout found for this group. Choose Advance Periods or Pay by Sessions.');
                }

                $oldDiscount = (float) $checkout->discount;
                if ($exclusionStatus !== 'none' && $discount <= 0) {
                    $discount = round(max(0, (float) $checkout->price - (float) $checkout->paid_price), 2);
                }
                if ($discount > (float) $checkout->price) {
                    abort(422, 'Discount cannot exceed checkout price.');
                }
                $remaining = max(0, round((float) $checkout->price - $discount - (float) $checkout->paid_price, 2));
                $paidAmount = isset($validated['amount']) ? round((float) $validated['amount'], 2) : $remaining;

                if ($paidAmount > $remaining) {
                    abort(422, 'Payment amount exceeds the checkout remaining balance.');
                }
                if ($paidAmount == 0.0 && $remaining > 0.0) {
                    abort(422, 'Provide a payment amount or apply a full discount/exclusion.');
                }

                $studentWallet = $this->ledger->schoolWalletForUser($student->user, $schoolId);
                $lockedWallet = Wallet::query()->lockForUpdate()->findOrFail($studentWallet->id);
                if ($paymentMethod === 'wallet' && $paidAmount > 0) {
                    if ((int) $lockedWallet->balance < (int) round($paidAmount)) {
                        abort(422, 'Insufficient wallet balance.');
                    }
                    $lockedWallet->balance = (int) $lockedWallet->balance - (int) round($paidAmount);
                    $lockedWallet->save();
                } elseif ((int) $lockedWallet->balance < 0 && ($paidAmount > 0 || $discount > $oldDiscount)) {
                    $offset = $paidAmount + max(0, $discount - $oldDiscount);
                    $lockedWallet->balance = min(0, (int) $lockedWallet->balance + (int) round($offset));
                    $lockedWallet->save();
                }

                $payoutService = app(PayoutService::class);
                $oldShare = (float) $checkout->paid_price > 0
                    ? $payoutService->computeCheckoutTeacherShare($checkout, $group, $schoolId)
                    : 0.0;

                $wasPaid = $checkout->status === 'paid';
                $checkout->discount = $discount;
                $checkout->discount_bearer = $discountBearer;
                $checkout->discount_reason = $discountReason;
                $checkout->exclusion_status = $exclusionStatus;
                $checkout->paid_price = round((float) $checkout->paid_price + $paidAmount, 2);
                $checkout->pay_date = Carbon::now();
                $checkout->payment_method = $paymentMethod;
                if ($notes) {
                    $checkout->notes = $notes;
                }
                $checkout->status = $checkout->paid_price >= ($checkout->price - $checkout->discount) ? 'paid' : 'paying';
                $checkout->save();

                if ($enrollment) {
                    $debtReduction = $paidAmount + max(0, $discount - $oldDiscount);
                    $updates = ['debt' => max(0, (float) $enrollment->pivot->debt - $debtReduction)];
                    if (! $wasPaid && $checkout->status === 'paid') {
                        $updates['nb_session'] = (int) $enrollment->pivot->nb_session + (int) $checkout->nb_session;
                    }
                    $group->students()->updateExistingPivot($student->id, $updates);
                }

                $receipt = Receipt::create([
                    'total' => $paidAmount,
                    'type' => 'debt',
                    'employee_id' => $actor->id,
                    'user_id' => $student->user->id,
                    'school_id' => $schoolId,
                ]);
                $receipt->services()->create([
                    'text' => trim($group->name . ' — M' . $checkout->month . ' ' . $teacherName . ' ' . $levelLabel),
                    'price' => $paidAmount,
                ]);

                $newShare = $payoutService->computeCheckoutTeacherShare($checkout, $group, $schoolId);
                $teacherAmount = max(0.0, round($newShare - $oldShare, 2));
                if ($teacherAmount > 0) {
                    $teacherWallet = $this->ledger->schoolWalletForUser($teacher->user, $schoolId);
                    $teacherWallet->balance = (int) $teacherWallet->balance + (int) round($teacherAmount);
                    $teacherWallet->save();
                }

                $this->ledger->record([
                    'user_id' => $student->user->id,
                    'school_id' => $schoolId,
                    'department_id' => $group->department_id,
                    'actor_id' => $actor->id,
                    'direction' => 'in',
                    'type' => $exclusionStatus !== 'none' && $paidAmount == 0.0 ? 'checkout_waiver' : 'group_checkout',
                    'payment_method' => $paymentMethod,
                    'amount' => $paidAmount,
                    'reference_type' => 'checkout',
                    'reference_id' => $checkout->id,
                    'notes' => trim(($group->name ?? 'Group') . ' (M' . $checkout->month . ')' . ($discountReason ? ' — ' . $discountReason : '')),
                ]);

                return response()->json([
                    'message' => 'Group payment recorded.',
                    'receipt' => $receipt->load(['user', 'employee', 'services']),
                    'checkout' => $checkout->fresh(),
                ], 200);
            }

            if (! $enrollment || ($enrollment->pivot->status ?? 'active') === 'stopped') {
                abort(422, 'Student must be actively enrolled in the group to pay in advance or by sessions.');
            }

            if ($mode === 'advance_periods') {
                $periodsCount = max(1, (int) ($validated['periods_count'] ?? 1));
                $periodPrice = (float) ($group->price_per_month ?? 0);
                $sessionsPerPeriod = max(1, (int) ($group->nb_session ?? 4));
                $maxMonth = max(
                    (int) ($group->current_month ?? 1),
                    (int) Checkout::withoutGlobalScope('tenant')
                        ->where('student_id', $student->id)
                        ->where('group_id', $group->id)
                        ->max('month')
                );
                $startMonth = $maxMonth + 1;

                $grossTotal = round($periodPrice * $periodsCount, 2);
                if ($exclusionStatus !== 'none' && $discount <= 0) {
                    $discount = $grossTotal;
                }
                if ($discount > $grossTotal) {
                    abort(422, 'Discount cannot exceed total advance price.');
                }
                $netDue = max(0, round($grossTotal - $discount, 2));
                $paidTotal = isset($validated['amount']) ? round((float) $validated['amount'], 2) : $netDue;
                if ($paidTotal > $netDue) {
                    abort(422, 'Paid amount exceeds net due for advance periods.');
                }

                $studentWallet = $this->ledger->schoolWalletForUser($student->user, $schoolId);
                $lockedWallet = Wallet::query()->lockForUpdate()->findOrFail($studentWallet->id);
                if ($paymentMethod === 'wallet' && $paidTotal > 0) {
                    if ((int) $lockedWallet->balance < (int) round($paidTotal)) {
                        abort(422, 'Insufficient wallet balance.');
                    }
                    $lockedWallet->balance = (int) $lockedWallet->balance - (int) round($paidTotal);
                    $lockedWallet->save();
                }

                $receipt = Receipt::create([
                    'total' => $paidTotal,
                    'type' => 'advance_periods',
                    'employee_id' => $actor->id,
                    'user_id' => $student->user->id,
                    'school_id' => $schoolId,
                ]);

                $createdCheckouts = [];
                $remainingDiscount = $discount;
                $remainingPaid = $paidTotal;
                $addedSessions = 0;

                for ($i = 0; $i < $periodsCount; $i++) {
                    $periodDiscount = min($periodPrice, $remainingDiscount);
                    $remainingDiscount = round($remainingDiscount - $periodDiscount, 2);
                    $periodNet = max(0, round($periodPrice - $periodDiscount, 2));
                    $periodPaid = min($periodNet, $remainingPaid);
                    $remainingPaid = round($remainingPaid - $periodPaid, 2);
                    $status = $periodPaid >= $periodNet ? 'paid' : ($periodPaid > 0 ? 'paying' : 'pending');

                    $checkout = Checkout::create([
                        'school_id' => $schoolId,
                        'student_id' => $student->id,
                        'group_id' => $group->id,
                        'month' => $startMonth + $i,
                        'nb_session' => $sessionsPerPeriod,
                        'price' => $periodPrice,
                        'discount' => $periodDiscount,
                        'discount_bearer' => $periodDiscount > 0 ? $discountBearer : null,
                        'discount_reason' => $periodDiscount > 0 || $exclusionStatus !== 'none' ? $discountReason : null,
                        'exclusion_status' => $exclusionStatus,
                        'paid_price' => $periodPaid,
                        'pay_date' => $periodPaid > 0 || $status === 'paid' ? Carbon::now() : null,
                        'payment_method' => $paymentMethod,
                        'status' => $status,
                        'teacher_percentage' => (int) ($group->percentage ?? 0),
                        'teacher_cut_type' => $group->teacher_cut_type ?: 'percentage',
                        'teacher_fixed_cut' => $group->teacher_cut_type === 'fixed' ? $group->teacher_fixed_cut : null,
                        'notes' => $notes ?: ('Advance period M' . ($startMonth + $i)),
                    ]);

                    if ($status === 'paid') {
                        $addedSessions += $sessionsPerPeriod;
                    }
                    $createdCheckouts[] = $checkout;
                }

                $unpaidCarry = max(0, round($netDue - $paidTotal, 2));
                $group->students()->updateExistingPivot($student->id, [
                    'nb_session' => (int) $enrollment->pivot->nb_session + $addedSessions,
                    'debt' => round((float) $enrollment->pivot->debt + $unpaidCarry, 2),
                ]);

                $receipt->services()->create([
                    'text' => trim($group->name . ' — ' . $periodsCount . ' period(s) advance (M' . $startMonth . '-M' . ($startMonth + $periodsCount - 1) . ')'),
                    'price' => $paidTotal,
                ]);

                if ($paidTotal > 0) {
                    $pct = (float) ($group->percentage ?? 0);
                    $teacherAmount = $group->teacher_cut_type === 'fixed'
                        ? 0
                        : round($paidTotal * $pct / 100, 2);
                    if ($teacherAmount > 0) {
                        $teacherWallet = $this->ledger->schoolWalletForUser($teacher->user, $schoolId);
                        $teacherWallet->balance = (int) $teacherWallet->balance + (int) round($teacherAmount);
                        $teacherWallet->save();
                    }
                }

                $this->ledger->record([
                    'user_id' => $student->user->id,
                    'school_id' => $schoolId,
                    'department_id' => $group->department_id,
                    'actor_id' => $actor->id,
                    'direction' => 'in',
                    'type' => 'group_checkout',
                    'payment_method' => $paymentMethod,
                    'amount' => $paidTotal,
                    'reference_type' => 'group',
                    'reference_id' => $group->id,
                    'notes' => trim(($group->name ?? 'Group') . ' — ' . $periodsCount . ' advance period(s)'),
                ]);

                return response()->json([
                    'message' => 'Advance period checkouts created.',
                    'receipt' => $receipt->load(['user', 'employee', 'services']),
                    'checkouts' => $createdCheckouts,
                ], 201);
            }

            // mode === 'by_sessions'
            $sessionsCount = max(1, (int) ($validated['sessions_count'] ?? 1));
            $unitPrice = round(((float) ($group->price_per_month ?? 0)) / max(1, (int) ($group->nb_session ?? 4)), 2);
            $defaultTotal = round($unitPrice * $sessionsCount, 2);
            $netDue = max(0, round($defaultTotal - $discount, 2));
            $paidTotal = isset($validated['amount']) ? round((float) $validated['amount'], 2) : $netDue;

            $studentWallet = $this->ledger->schoolWalletForUser($student->user, $schoolId);
            $lockedWallet = Wallet::query()->lockForUpdate()->findOrFail($studentWallet->id);
            if ($paymentMethod === 'wallet' && $paidTotal > 0) {
                if ((int) $lockedWallet->balance < (int) round($paidTotal)) {
                    abort(422, 'Insufficient wallet balance.');
                }
                $lockedWallet->balance = (int) $lockedWallet->balance - (int) round($paidTotal);
                $lockedWallet->save();
            }

            $receipt = Receipt::create([
                'total' => $paidTotal,
                'type' => 'sessions',
                'employee_id' => $actor->id,
                'user_id' => $student->user->id,
                'school_id' => $schoolId,
            ]);
            $receipt->services()->create([
                'text' => trim($group->name . ' — ' . $sessionsCount . ' session(s) ' . $teacherName),
                'price' => $paidTotal,
                'qte' => $sessionsCount,
            ]);

            $group->students()->updateExistingPivot($student->id, [
                'nb_paid_session' => (int) $enrollment->pivot->nb_paid_session + $sessionsCount,
                'nb_session' => (int) $enrollment->pivot->nb_session + $sessionsCount,
            ]);

            if ($paidTotal > 0) {
                $this->ledger->record([
                    'user_id' => $student->user->id,
                    'school_id' => $schoolId,
                    'department_id' => $group->department_id,
                    'actor_id' => $actor->id,
                    'direction' => 'in',
                    'type' => 'session_payment',
                    'payment_method' => $paymentMethod,
                    'amount' => $paidTotal,
                    'reference_type' => 'group',
                    'reference_id' => $group->id,
                    'notes' => trim(($group->name ?? 'Group') . ' — ' . $sessionsCount . ' session(s)'),
                ]);
            }

            return response()->json([
                'message' => 'Session payment recorded.',
                'receipt' => $receipt->load(['user', 'employee', 'services']),
            ], 201);
        });
    }
}
