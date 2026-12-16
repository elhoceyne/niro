<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\WalletAddRequest;
use App\Models\Receipt;
use App\Models\School;
use App\Models\Student;
use App\Models\User;
use App\Models\Wallet;
use App\Services\TenantContext;
use App\Services\TransactionLedgerService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class WalletController extends Controller
{
    public function __construct(
        protected TransactionLedgerService $ledger
    ) {
    }

    public function add(WalletAddRequest $request)
    {
        $validated = $request->validated();
        $actor = auth('api')->user() ?? $request->user();
        if (! $actor instanceof User) {
            abort(401, 'Unauthorized');
        }

        $targetUserId = $request->input('user.id') ?: $request->input('user_id') ?: $actor->id;
        $user = User::with('student')->findOrFail($targetUserId);

        $schoolId = app(TenantContext::class)->schoolId() ?: $user->school_id ?: $actor->school_id;
        $this->authorizeWalletAccess($actor, $user, $user->student, $schoolId);

        if ($schoolId && $actor->role !== 'admin' && (string) $user->id !== (string) $actor->id && ! $user->belongsToSchool((string) $schoolId)) {
            abort(403, 'Forbidden');
        }

        $type = ($validated['type'] ?? 'deposit') === 'withdraw' ? 'withdraw' : 'deposit';
        $absAmount = abs((float) $validated['amount']);
        $signedAmount = $type === 'withdraw' ? -$absAmount : $absAmount;

        return DB::transaction(function () use ($request, $validated, $actor, $user, $schoolId, $type, $absAmount, $signedAmount) {
            $wallet = $this->ledger->schoolWalletForUser($user, $schoolId);
            $wallet = Wallet::query()->whereKey($wallet->id)->lockForUpdate()->firstOrFail();

            $wallet->balance = (int) $wallet->balance + (int) round($signedAmount);
            $wallet->save();

            $this->ledger->record([
                'user_id' => $user->id,
                'school_id' => $schoolId,
                'department_id' => app(TenantContext::class)->departmentId() ?: $user->department_id,
                'actor_id' => $actor->id,
                'direction' => $type === 'withdraw' ? 'out' : 'in',
                'type' => $type === 'withdraw' ? 'wallet_withdraw' : 'wallet_deposit',
                'payment_method' => (string) $request->input('payment_method', 'cash'),
                'amount' => $absAmount,
                'reference_type' => 'wallet',
                'reference_id' => $wallet->id,
                'occurred_at' => ! empty($validated['date']) ? Carbon::parse($validated['date']) : Carbon::now(),
            ]);

            return response()->json([
                'wallet' => $wallet,
                'message' => 'Wallet updated successfully',
            ], 200);
        });
    }

    public function deposit(Request $request)
    {
        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'gt:0'],
            'student_user_id' => ['nullable', 'uuid', 'exists:users,id'],
            'student_id' => ['nullable', 'uuid', 'exists:students,id'],
            'payment_method' => ['nullable', 'string', 'in:cash,bank_transfer,card,ccp,baridimob'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'auto_settle' => ['nullable', 'boolean'],
        ]);

        $actor = auth('api')->user() ?? $request->user();
        if (! $actor instanceof User) {
            abort(401, 'Unauthorized');
        }

        $schoolId = app(TenantContext::class)->schoolId() ?: $actor->school_id;

        $student = null;
        $targetUser = null;

        if (! empty($validated['student_id'])) {
            $student = Student::with('user')->findOrFail($validated['student_id']);
            $targetUser = $student->user;
        } elseif (! empty($validated['student_user_id'])) {
            $targetUser = User::with('student')->findOrFail($validated['student_user_id']);
            $student = $targetUser->student;
        } else {
            $targetUser = $actor;
            $student = $actor->student;
        }

        if (! $targetUser) {
            abort(422, 'Target user account not found.');
        }

        $this->authorizeWalletAccess($actor, $targetUser, $student, $schoolId);

        if ($schoolId && $actor->role !== 'admin' && ! $targetUser->belongsToSchool((string) $schoolId)) {
            abort(403, 'Forbidden');
        }

        return DB::transaction(function () use ($validated, $actor, $targetUser, $student, $schoolId) {
            $resolvedSchoolId = $schoolId ?: $targetUser->school_id;
            $wallet = $this->ledger->schoolWalletForUser($targetUser, $resolvedSchoolId);

            $amount = (float) $validated['amount'];
            $paymentMethod = (string) ($validated['payment_method'] ?? 'cash');

            $wallet->balance = (int) $wallet->balance + (int) round($amount);
            $wallet->save();

            $transaction = $this->ledger->record([
                'user_id' => $targetUser->id,
                'school_id' => $resolvedSchoolId,
                'department_id' => app(TenantContext::class)->departmentId() ?: $targetUser->department_id,
                'actor_id' => $actor->id,
                'direction' => 'in',
                'type' => 'wallet_deposit',
                'payment_method' => $paymentMethod,
                'amount' => $amount,
                'reference_type' => 'wallet',
                'reference_id' => $wallet->id,
                'notes' => $validated['notes'] ?? null,
            ]);

            $receipt = Receipt::create([
                'total' => $amount,
                'type' => 'wallet_deposit',
                'user_id' => $targetUser->id,
                'employee_id' => $actor->id,
                'school_id' => $resolvedSchoolId,
            ]);

            $receipt->services()->create([
                'text' => 'Wallet deposit (' . $paymentMethod . ')',
                'price' => $amount,
            ]);
            $receipt->load(['user', 'employee', 'services']);

            $autoSettle = array_key_exists('auto_settle', $validated) ? (bool) $validated['auto_settle'] : true;
            $autoSettlement = null;

            if ($autoSettle && $student) {
                $autoSettlement = $this->ledger->autoSettlePendingCheckouts($student, $resolvedSchoolId, $actor);
                $wallet->refresh();
            }

            return response()->json([
                'wallet' => $wallet,
                'transaction' => $transaction,
                'receipt' => $receipt,
                'auto_settlement' => $autoSettlement,
            ], 200);
        });
    }

    public function updateSettings(Request $request, string $id)
    {
        $validated = $request->validate([
            'auto_checkout' => ['required', 'boolean'],
        ]);

        $actor = auth('api')->user() ?? $request->user();
        if (! $actor instanceof User) {
            abort(401, 'Unauthorized');
        }

        $wallet = Wallet::findOrFail($id);
        $tenantSchoolId = app(TenantContext::class)->schoolId();

        if (
            $tenantSchoolId
            && $wallet->school_id
            && (string) $wallet->school_id !== (string) $tenantSchoolId
            && $actor->role !== 'admin'
        ) {
            abort(403, 'Forbidden');
        }

        $targetUser = User::with('student')->find($wallet->user_id);
        $this->authorizeWalletAccess($actor, $targetUser, $targetUser?->student, $wallet->school_id ?: $tenantSchoolId);

        $wallet->auto_checkout = (bool) $validated['auto_checkout'];
        $wallet->save();

        return response()->json([
            'wallet' => $wallet,
        ], 200);
    }

    public function show(Request $request, $id)
    {
        $user = User::with('student')->findOrFail($id);
        $actor = auth('api')->user() ?? $request->user();
        $schoolId = app(TenantContext::class)->schoolId();

        if ($actor instanceof User) {
            $this->authorizeWalletAccess($actor, $user, $user->student, $schoolId ?: $user->school_id);
        }

        $wallet = $this->ledger->schoolWalletForUser($user, $schoolId ?: $user->school_id);

        return response()->json($wallet, 200);
    }

    public function transactions(Request $request, $id = null)
    {
        if ($id) {
            $user = User::findOrFail($id);
        } else {
            $userId = $request->user()?->id ?? ($request->user['id'] ?? null);
            $user = User::findOrFail($userId);
        }

        $period = $request->input('period');
        $grouping = $request->input('grouping');
        $schoolId = app(TenantContext::class)->schoolId();

        $query = $user->transactions();

        if ($schoolId) {
            $query->where(function ($q) use ($schoolId): void {
                $q->where('school_id', $schoolId)->orWhereNull('school_id');
            });
        }

        if ($period === '1h') {
            $query->where('created_at', '>=', Carbon::now()->subHour());
        } elseif ($period === 'day') {
            $query->whereDate('created_at', Carbon::today());
        } elseif ($period === 'week') {
            $query->whereBetween('created_at', [Carbon::now()->startOfWeek(), Carbon::now()->endOfWeek()]);
        } elseif ($period === '10days') {
            $query->where('created_at', '>=', Carbon::now()->subDays(10)->startOfDay());
        } elseif ($period === 'month') {
            $query->whereYear('created_at', Carbon::now()->year)
                ->whereMonth('created_at', Carbon::now()->month);
        }

        $rows = $query->orderBy('created_at')->get();

        $grouped = [];
        foreach ($rows as $tx) {
            $ts = Carbon::parse($tx->occurred_at ?? $tx->created_at);
            $dateKey = match ($grouping) {
                '1h' => $ts->format('Y-m-d H:00:00'),
                'day' => $ts->format('Y-m-d'),
                'week' => $ts->format('Y-m') . '-week:' . $ts->isoWeek(),
                'month' => $ts->format('Y-m'),
                default => $ts->toDateTimeString(),
            };

            $signedAmount = ($tx->direction ?? 'in') === 'out'
                ? -abs((float) $tx->amount)
                : (float) $tx->amount;

            if (! isset($grouped[$dateKey])) {
                $grouped[$dateKey] = 0.0;
            }
            $grouped[$dateKey] += $signedAmount;
        }

        $result = [];
        foreach ($grouped as $date => $total) {
            $result[] = [
                'date' => $date,
                'total' => round($total, 2),
            ];
        }

        return response()->json($result, 200);
    }

    protected function authorizeWalletAccess(User $actor, ?User $targetUser, ?Student $student, ?string $schoolId): void
    {
        if ($actor->role === 'admin') {
            return;
        }

        if ($targetUser && (string) $targetUser->id === (string) $actor->id) {
            return;
        }

        if (in_array($actor->role, ['supervisor', 'parent'], true)) {
            $supervisor = $actor->supervisor;
            if ($supervisor && $student && (string) $student->supervisor_id === (string) $supervisor->id) {
                return;
            }

            if ($supervisor && $targetUser && Student::where('user_id', $targetUser->id)->where('supervisor_id', $supervisor->id)->exists()) {
                return;
            }

            abort(403, 'You can only manage wallets for your linked students.');
        }

        if ($this->isAuthorizedStaff($actor, $schoolId)) {
            return;
        }

        abort(403, 'You are not authorized to access this wallet.');
    }

    protected function isAuthorizedStaff(User $actor, ?string $schoolId): bool
    {
        if ($actor->role === 'admin') {
            return true;
        }

        if ($schoolId) {
            if (School::query()->whereKey($schoolId)->where('owner_id', $actor->id)->exists()) {
                return true;
            }

            $isSchoolAdmin = DB::table('school_user')
                ->where('school_id', $schoolId)
                ->where('user_id', $actor->id)
                ->whereIn('role', ['owner', 'admin'])
                ->exists();
            if ($isSchoolAdmin) {
                return true;
            }
        }

        if ($actor->role === 'employee') {
            return $actor->permissions()
                ->when($schoolId, function ($q) use ($schoolId): void {
                    $q->where(function ($sub) use ($schoolId): void {
                        $sub->where('school_id', $schoolId)->orWhereNull('school_id');
                    });
                })
                ->whereIn('name', ['financials', 'students', 'users', 'user-management'])
                ->exists();
        }

        return false;
    }
}
