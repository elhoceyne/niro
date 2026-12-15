<?php

namespace App\Services;

use App\Models\Checkout;
use App\Models\Group;
use App\Models\Receipt;
use App\Models\Student;
use App\Models\Transaction;
use App\Models\User;
use App\Models\Wallet;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class TransactionLedgerService
{
    public function schoolWalletForUser(User $user, ?string $schoolId): Wallet
    {
        $resolvedSchoolId = $schoolId ?: $user->school_id;

        if ($resolvedSchoolId) {
            $existing = Wallet::query()
                ->where('user_id', $user->id)
                ->where('school_id', $resolvedSchoolId)
                ->first();
            if ($existing) {
                return $existing;
            }

            // Re-associate an un-scoped legacy wallet if this user only had one null-school wallet.
            $legacy = Wallet::query()
                ->where('user_id', $user->id)
                ->whereNull('school_id')
                ->first();
            if ($legacy) {
                $legacy->school_id = $resolvedSchoolId;
                if ($legacy->auto_checkout === null) {
                    $legacy->auto_checkout = true;
                }
                $legacy->save();

                return $legacy;
            }

            return Wallet::create([
                'user_id' => $user->id,
                'school_id' => $resolvedSchoolId,
                'balance' => 0,
                'auto_checkout' => true,
            ]);
        }

        return $user->wallet()->firstOrCreate([], [
            'balance' => 0,
            'auto_checkout' => true,
        ]);
    }

    public function record(array $attributes): Transaction
    {
        $tenant = app(TenantContext::class);
        $userId = $attributes['user_id'] ?? null;
        $userSchoolId = null;
        if ($userId) {
            $userSchoolId = User::query()->whereKey($userId)->value('school_id');
        }

        $schoolId = $attributes['school_id'] ?? $tenant->schoolId() ?? $userSchoolId;
        $departmentId = $attributes['department_id'] ?? $tenant->departmentId();
        $actorId = $attributes['actor_id'] ?? auth('api')->id();

        $direction = in_array(($attributes['direction'] ?? 'in'), ['in', 'out'], true)
            ? $attributes['direction']
            : 'in';

        $amount = (float) ($attributes['amount'] ?? 0);

        return Transaction::create([
            'user_id' => $userId ?? $actorId,
            'school_id' => $schoolId,
            'department_id' => $departmentId,
            'actor_id' => $actorId,
            'direction' => $direction,
            'type' => (string) ($attributes['type'] ?? 'general'),
            'payment_method' => (string) ($attributes['payment_method'] ?? 'cash'),
            'amount' => abs($amount),
            'reference_type' => $attributes['reference_type'] ?? null,
            'reference_id' => $attributes['reference_id'] ?? null,
            'notes' => $attributes['notes'] ?? null,
            'occurred_at' => $attributes['occurred_at'] ?? Carbon::now(),
        ]);
    }

    /**
     * Automatically settles open checkouts (status in pending/paying) using a student's
     * per-school wallet balance when auto_checkout is enabled.
     *
     * @return array{settled_count:int,total_deducted:float,receipt:?Receipt,remaining_balance:int}
     */
    public function autoSettlePendingCheckouts(Student $student, ?string $schoolId = null, ?User $actor = null): array
    {
        $student->loadMissing('user');
        if (! $student->user) {
            return ['settled_count' => 0, 'total_deducted' => 0.0, 'receipt' => null, 'remaining_balance' => 0];
        }

        $resolvedSchoolId = $schoolId ?: app(TenantContext::class)->schoolId() ?: $student->user->school_id;

        return DB::transaction(function () use ($student, $resolvedSchoolId, $actor): array {
            $wallet = $this->schoolWalletForUser($student->user, $resolvedSchoolId);
            $wallet = Wallet::query()->whereKey($wallet->id)->lockForUpdate()->firstOrFail();

            if (! $wallet->auto_checkout || (int) $wallet->balance <= 0) {
                return [
                    'settled_count' => 0,
                    'total_deducted' => 0.0,
                    'receipt' => null,
                    'remaining_balance' => (int) $wallet->balance,
                ];
            }

            $pendingCheckouts = Checkout::withoutGlobalScope('tenant')
                ->where('student_id', $student->id)
                ->when($resolvedSchoolId, fn ($q) => $q->where('school_id', $resolvedSchoolId))
                ->whereIn('status', ['pending', 'paying'])
                ->orderBy('created_at', 'asc')
                ->lockForUpdate()
                ->get();

            if ($pendingCheckouts->isEmpty()) {
                return [
                    'settled_count' => 0,
                    'total_deducted' => 0.0,
                    'receipt' => null,
                    'remaining_balance' => (int) $wallet->balance,
                ];
            }

            $settledCount = 0;
            $totalDeducted = 0.0;
            $receipt = null;

            foreach ($pendingCheckouts as $checkout) {
                if ((int) $wallet->balance <= 0) {
                    break;
                }

                $netDue = max(0.0, (float) $checkout->price - (float) $checkout->discount - (float) $checkout->paid_price);
                if ($netDue <= 0) {
                    continue;
                }

                $payAmount = (float) min((int) $wallet->balance, (int) round($netDue));
                if ($payAmount <= 0) {
                    break;
                }

                $wasPaid = $checkout->status === 'paid';
                $checkout->paid_price = (float) $checkout->paid_price + $payAmount;
                $checkout->pay_date = Carbon::now();
                $checkout->payment_method = 'wallet';
                $checkout->status = $checkout->paid_price >= ($checkout->price - $checkout->discount) ? 'paid' : 'paying';
                $checkout->save();

                $group = Group::withoutGlobalScope('tenant')->with('teacher.user', 'level')->find($checkout->group_id);
                if ($group) {
                    $pivotRow = $group->students()->whereKey($student->id)->first();
                    if ($pivotRow) {
                        $updates = [
                            'debt' => max(0, (float) $pivotRow->pivot->debt - $payAmount),
                        ];
                        if (! $wasPaid && $checkout->status === 'paid') {
                            $updates['nb_session'] = (int) $pivotRow->pivot->nb_session + (int) $checkout->nb_session;
                        }
                        $group->students()->updateExistingPivot($student->id, $updates);
                    }
                }

                $wallet->balance = (int) $wallet->balance - (int) $payAmount;
                $wallet->save();

                if ($receipt === null) {
                    $receipt = Receipt::create([
                        'total' => 0,
                        'type' => 'wallet_auto_checkout',
                        'user_id' => $student->user->id,
                        'employee_id' => $actor?->id ?? $student->user->id,
                        'school_id' => $resolvedSchoolId,
                    ]);
                }

                $teacherName = trim(($group?->teacher?->user?->firstname ?? '') . ' ' . ($group?->teacher?->user?->lastname ?? ''));
                $receipt->services()->create([
                    'text' => trim(($group?->name ?? 'Group') . ' — Auto-checkout (' . $teacherName . ')'),
                    'price' => $payAmount,
                ]);

                $this->record([
                    'user_id' => $student->user->id,
                    'school_id' => $resolvedSchoolId,
                    'department_id' => $group?->department_id,
                    'actor_id' => $actor?->id ?? $student->user->id,
                    'direction' => 'in',
                    'type' => 'wallet_auto_checkout',
                    'payment_method' => 'wallet',
                    'amount' => $payAmount,
                    'reference_type' => 'checkout',
                    'reference_id' => $checkout->id,
                    'notes' => 'Automatic wallet checkout for ' . ($group?->name ?? 'Group'),
                ]);

                $settledCount++;
                $totalDeducted += $payAmount;
            }

            if ($receipt !== null) {
                $receipt->update(['total' => $totalDeducted]);
                $receipt->load(['user', 'employee', 'services']);
            }

            return [
                'settled_count' => $settledCount,
                'total_deducted' => $totalDeducted,
                'receipt' => $receipt,
                'remaining_balance' => (int) $wallet->balance,
            ];
        });
    }
}
