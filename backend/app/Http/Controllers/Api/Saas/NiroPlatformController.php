<?php

namespace App\Http\Controllers\Api\Saas;

use App\Http\Controllers\Controller;
use App\Models\NiroEmployeeSchool;
use App\Models\NiroSubscriptionPlan;
use App\Models\NiroSystemExpense;
use App\Models\Permission;
use App\Models\School;
use App\Models\Transaction;
use App\Models\User;
use App\Models\Wallet;
use App\Services\TransactionLedgerService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class NiroPlatformController extends Controller
{
    public function __construct(
        protected TransactionLedgerService $ledger
    ) {
    }

    public function plans(Request $request): JsonResponse
    {
        $this->authorizePlatformStaff($request);
        $plans = NiroSubscriptionPlan::query()
            ->orderBy('sort_order')
            ->orderBy('monthly_price')
            ->get();

        return response()->json(['data' => $plans], 200);
    }

    public function storePlan(Request $request): JsonResponse
    {
        $this->authorizeSuperAdminOnly($request);

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50', 'alpha_dash', 'unique:niro_subscription_plans,code'],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'monthly_price' => ['required', 'integer', 'min:0'],
            'annual_price' => ['nullable', 'integer', 'min:0'],
            'annual_discount_percent' => ['nullable', 'integer', 'min:0', 'max:90'],
            'max_departments' => ['nullable', 'integer', 'min:1'],
            'max_students' => ['nullable', 'integer', 'min:1'],
            'max_groups' => ['nullable', 'integer', 'min:1'],
            'max_products' => ['nullable', 'integer', 'min:0'],
            'max_dawarat' => ['nullable', 'integer', 'min:0'],
            'features' => ['nullable', 'array'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $discountPct = (int) ($validated['annual_discount_percent'] ?? 20);
        $annualPrice = array_key_exists('annual_price', $validated) && $validated['annual_price'] !== null
            ? (int) $validated['annual_price']
            : (int) round(((int) $validated['monthly_price']) * 12 * (100 - $discountPct) / 100);

        $plan = NiroSubscriptionPlan::create([
            'code' => strtolower($validated['code']),
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'monthly_price' => (int) $validated['monthly_price'],
            'annual_price' => $annualPrice,
            'annual_discount_percent' => $discountPct,
            'max_departments' => $validated['max_departments'] ?? 1,
            'max_students' => $validated['max_students'] ?? 250,
            'max_groups' => $validated['max_groups'] ?? 25,
            'max_products' => $validated['max_products'] ?? 100,
            'max_dawarat' => $validated['max_dawarat'] ?? 10,
            'features' => $validated['features'] ?? [],
            'is_active' => $validated['is_active'] ?? true,
            'sort_order' => (int) ($validated['sort_order'] ?? 10),
        ]);

        return response()->json(['plan' => $plan], 201);
    }

    public function updatePlan(Request $request, string $id): JsonResponse
    {
        $this->authorizeSuperAdminOnly($request);
        $plan = NiroSubscriptionPlan::findOrFail($id);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'description' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'monthly_price' => ['sometimes', 'required', 'integer', 'min:0'],
            'annual_price' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'annual_discount_percent' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:90'],
            'max_departments' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'max_students' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'max_groups' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'max_products' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'max_dawarat' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'features' => ['sometimes', 'nullable', 'array'],
            'is_active' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        if (
            (array_key_exists('monthly_price', $validated) || array_key_exists('annual_discount_percent', $validated))
            && ! array_key_exists('annual_price', $validated)
        ) {
            $m = (int) ($validated['monthly_price'] ?? $plan->monthly_price);
            $d = (int) ($validated['annual_discount_percent'] ?? $plan->annual_discount_percent);
            $validated['annual_price'] = (int) round($m * 12 * (100 - $d) / 100);
        }

        $plan->update($validated);

        return response()->json(['plan' => $plan->fresh()], 200);
    }

    public function employees(Request $request): JsonResponse
    {
        $this->authorizePlatformStaff($request);

        $employees = User::query()
            ->whereIn('role', ['admin', 'employee'])
            ->where(function ($q): void {
                $q->where('role', 'admin')
                    ->orWhereNull('school_id')
                    ->orWhereExists(function ($sub): void {
                        $sub->selectRaw('1')
                            ->from('niro_employee_schools')
                            ->whereColumn('niro_employee_schools.employee_user_id', 'users.id');
                    });
            })
            ->with([
                'permissions' => fn ($q) => $q->whereNull('school_id'),
            ])
            ->orderBy('role')
            ->orderBy('firstname')
            ->get();

        $assignmentsByUser = NiroEmployeeSchool::query()
            ->with('school:id,name,slug,plan,status')
            ->get()
            ->groupBy('employee_user_id');

        $rows = $employees->map(function (User $u) use ($assignmentsByUser): array {
            $assigned = $assignmentsByUser->get($u->id, collect());
            return [
                'id' => $u->id,
                'firstname' => $u->firstname,
                'lastname' => $u->lastname,
                'email' => $u->email,
                'role' => $u->role,
                'permissions' => $u->role === 'admin'
                    ? ['*']
                    : $u->permissions->pluck('name')->values()->all(),
                'assigned_schools' => $assigned->map(fn (NiroEmployeeSchool $a): array => [
                    'id' => $a->school_id,
                    'name' => $a->school?->name,
                    'slug' => $a->school?->slug,
                    'plan' => $a->school?->plan,
                    'status' => $a->school?->status,
                    'role_note' => $a->role_note,
                ])->values()->all(),
            ];
        })->values()->all();

        return response()->json(['data' => $rows], 200);
    }

    public function createEmployee(Request $request): JsonResponse
    {
        $actor = $this->authorizeSuperAdminOnly($request);

        $validated = $request->validate([
            'firstname' => ['required', 'string', 'max:100'],
            'lastname' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'unique:users,email'],
            'password' => ['required', 'string', 'min:6'],
            'gender' => ['nullable', 'string', 'in:male,female'],
            'birthdate' => ['nullable', 'date'],
            'birthplace' => ['nullable', 'string', 'max:120'],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string', 'max:100'],
            'assigned_school_ids' => ['nullable', 'array'],
            'assigned_school_ids.*' => ['uuid', 'exists:schools,id'],
            'role_note' => ['nullable', 'string', 'max:160'],
        ]);

        $employee = DB::transaction(function () use ($validated, $actor) {
            $user = User::create([
                'firstname' => $validated['firstname'],
                'lastname' => $validated['lastname'],
                'email' => $validated['email'],
                'password' => Hash::make($validated['password']),
                'role' => 'employee',
                'gender' => $validated['gender'] ?? 'male',
                'birthdate' => $validated['birthdate'] ?? '1992-01-01',
                'birthplace' => $validated['birthplace'] ?? 'Algiers',
                'school_id' => null,
            ]);

            $permNames = collect($validated['permissions'] ?? ['saas_clients', 'saas_financials'])
                ->map(fn ($p) => trim((string) $p))
                ->filter()
                ->unique();

            foreach ($permNames as $permName) {
                Permission::create([
                    'user_id' => $user->id,
                    'school_id' => null,
                    'name' => $permName,
                ]);
            }

            foreach ($validated['assigned_school_ids'] ?? [] as $schoolId) {
                NiroEmployeeSchool::create([
                    'employee_user_id' => $user->id,
                    'school_id' => $schoolId,
                    'role_note' => $validated['role_note'] ?? 'Account Manager',
                    'assigned_by' => $actor->id,
                ]);
            }

            return $user;
        });

        return response()->json(['employee' => $employee->fresh('permissions')], 201);
    }

    public function syncEmployeeAssignments(Request $request, string $userId): JsonResponse
    {
        $actor = $this->authorizeSuperAdminOnly($request);
        $target = User::findOrFail($userId);
        if ($target->role === 'admin') {
            abort(403, 'Platform super-administrator permissions are immutable.');
        }

        $validated = $request->validate([
            'permissions' => ['sometimes', 'array'],
            'permissions.*' => ['string', 'max:100'],
            'assigned_school_ids' => ['sometimes', 'array'],
            'assigned_school_ids.*' => ['uuid', 'exists:schools,id'],
            'role_note' => ['nullable', 'string', 'max:160'],
        ]);

        DB::transaction(function () use ($target, $validated, $actor): void {
            if (array_key_exists('permissions', $validated)) {
                Permission::query()
                    ->where('user_id', $target->id)
                    ->whereNull('school_id')
                    ->delete();

                $permNames = collect($validated['permissions'])
                    ->map(fn ($p) => trim((string) $p))
                    ->filter()
                    ->unique();

                foreach ($permNames as $name) {
                    Permission::create([
                        'user_id' => $target->id,
                        'school_id' => null,
                        'name' => $name,
                    ]);
                }
            }

            if (array_key_exists('assigned_school_ids', $validated)) {
                NiroEmployeeSchool::query()->where('employee_user_id', $target->id)->delete();
                foreach ($validated['assigned_school_ids'] as $schoolId) {
                    NiroEmployeeSchool::create([
                        'employee_user_id' => $target->id,
                        'school_id' => $schoolId,
                        'role_note' => $validated['role_note'] ?? 'Account Manager',
                        'assigned_by' => $actor->id,
                    ]);
                }
            }
        });

        return response()->json([
            'message' => 'Niro employee assignments updated.',
            'permissions' => Permission::query()->where('user_id', $target->id)->whereNull('school_id')->pluck('name'),
            'assigned_school_ids' => NiroEmployeeSchool::query()->where('employee_user_id', $target->id)->pluck('school_id'),
        ], 200);
    }

    public function expenses(Request $request): JsonResponse
    {
        $this->authorizePlatformStaff($request);

        $expenses = NiroSystemExpense::query()
            ->with(['employee:id,firstname,lastname,email', 'recorder:id,firstname,lastname'])
            ->orderByDesc('due_date')
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['data' => $expenses], 200);
    }

    public function storeExpense(Request $request): JsonResponse
    {
        $actor = $this->authorizePlatformStaff($request);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'category' => ['nullable', 'string', 'in:salary,infrastructure,marketing,legal,operations,other'],
            'recurrence' => ['nullable', 'string', 'in:one_time,monthly,yearly'],
            'amount' => ['required', 'integer', 'gt:0'],
            'due_date' => ['required', 'date'],
            'status' => ['nullable', 'string', 'in:pending,paid'],
            'employee_user_id' => ['nullable', 'uuid', 'exists:users,id'],
            'payment_method' => ['nullable', 'string', 'max:30'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $expense = DB::transaction(function () use ($validated, $actor) {
            $status = (string) ($validated['status'] ?? 'pending');
            $paidAt = $status === 'paid' ? now() : null;

            $expense = NiroSystemExpense::create([
                'title' => $validated['title'],
                'category' => $validated['category'] ?? 'operations',
                'recurrence' => $validated['recurrence'] ?? 'one_time',
                'amount' => (int) $validated['amount'],
                'due_date' => Carbon::parse($validated['due_date'])->toDateString(),
                'paid_at' => $paidAt,
                'status' => $status,
                'employee_user_id' => $validated['employee_user_id'] ?? null,
                'recorded_by' => $actor->id,
                'payment_method' => $validated['payment_method'] ?? 'bank_transfer',
                'notes' => $validated['notes'] ?? null,
            ]);

            if ($status === 'paid') {
                $this->debitPlatformWallet((int) $expense->amount, $actor);
                $tx = $this->ledger->record([
                    'school_id' => null,
                    'department_id' => null,
                    'user_id' => $expense->employee_user_id ?? $actor->id,
                    'actor_id' => $actor->id,
                    'direction' => 'out',
                    'type' => 'niro_expense',
                    'payment_method' => $expense->payment_method,
                    'amount' => $expense->amount,
                    'reference_type' => 'niro_system_expense',
                    'reference_id' => $expense->id,
                    'notes' => trim($expense->title . ' (' . $expense->category . ' / ' . $expense->recurrence . ')'),
                    'occurred_at' => now(),
                ]);
                if ($tx->school_id !== null || $tx->department_id !== null) {
                    $tx->forceFill(['school_id' => null, 'department_id' => null])->save();
                }
            }

            return $expense;
        });

        return response()->json([
            'expense' => $expense->load(['employee:id,firstname,lastname,email', 'recorder:id,firstname,lastname']),
        ], 201);
    }

    public function payExpense(Request $request, string $id): JsonResponse
    {
        $actor = $this->authorizePlatformStaff($request);

        $validated = $request->validate([
            'payment_method' => ['nullable', 'string', 'max:30'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $expense = DB::transaction(function () use ($id, $validated, $actor) {
            $expense = NiroSystemExpense::query()->lockForUpdate()->findOrFail($id);
            if ($expense->status === 'paid') {
                return $expense;
            }

            $method = $validated['payment_method'] ?? $expense->payment_method ?: 'bank_transfer';
            $expense->status = 'paid';
            $expense->paid_at = now();
            $expense->payment_method = $method;
            if (! empty($validated['notes'])) {
                $expense->notes = $validated['notes'];
            }
            $expense->save();

            $this->debitPlatformWallet((int) $expense->amount, $actor);

            $tx = $this->ledger->record([
                'school_id' => null,
                'department_id' => null,
                'user_id' => $expense->employee_user_id ?? $actor->id,
                'actor_id' => $actor->id,
                'direction' => 'out',
                'type' => 'niro_expense',
                'payment_method' => $method,
                'amount' => $expense->amount,
                'reference_type' => 'niro_system_expense',
                'reference_id' => $expense->id,
                'notes' => trim($expense->title . ' (' . $expense->category . ')'),
                'occurred_at' => now(),
            ]);
            if ($tx->school_id !== null || $tx->department_id !== null) {
                $tx->forceFill(['school_id' => null, 'department_id' => null])->save();
            }

            return $expense;
        });

        return response()->json([
            'expense' => $expense->load(['employee:id,firstname,lastname,email', 'recorder:id,firstname,lastname']),
        ], 200);
    }

    public function financials(Request $request): JsonResponse
    {
        $user = $this->authorizePlatformStaff($request);
        $assignedSchoolIds = $this->assignedSchoolIdsForUser($user);

        $saasRevenueQuery = Transaction::query()
            ->where('type', 'saas_subscription')
            ->where('direction', 'in')
            ->when(is_array($assignedSchoolIds), fn ($q) => $q->whereIn('school_id', $assignedSchoolIds));

        $totalSaasRevenue = (float) (clone $saasRevenueQuery)->sum(DB::raw('ABS(amount)'));

        $paidExpensesTotal = (float) NiroSystemExpense::query()
            ->where('status', 'paid')
            ->sum('amount');

        $pendingExpensesTotal = (float) NiroSystemExpense::query()
            ->where('status', 'pending')
            ->sum('amount');

        $recurringMonthlySalaries = (float) NiroSystemExpense::query()
            ->where('category', 'salary')
            ->where('recurrence', 'monthly')
            ->sum('amount');

        $schoolsQuery = School::query()
            ->when(is_array($assignedSchoolIds), fn ($q) => $q->whereIn('id', $assignedSchoolIds));

        $plansMap = NiroSubscriptionPlan::query()->pluck('monthly_price', 'code');
        $estimatedMrr = (float) (clone $schoolsQuery)
            ->where('status', 'active')
            ->get(['id', 'plan'])
            ->sum(fn (School $s) => (float) ($plansMap[strtolower((string) $s->plan)] ?? 0));

        $recentTransactions = Transaction::query()
            ->with(['school:id,name,slug', 'actor:id,firstname,lastname,email'])
            ->whereIn('type', ['saas_subscription', 'niro_expense'])
            ->when(is_array($assignedSchoolIds), function ($q) use ($assignedSchoolIds): void {
                $q->where(function ($sub) use ($assignedSchoolIds): void {
                    $sub->whereIn('school_id', $assignedSchoolIds)
                        ->orWhereNull('school_id');
                });
            })
            ->orderByDesc('occurred_at')
            ->orderByDesc('created_at')
            ->limit(40)
            ->get();

        return response()->json([
            'scope' => is_array($assignedSchoolIds) ? 'assigned_clients' : 'global',
            'assigned_school_ids' => $assignedSchoolIds,
            'summary' => [
                'saas_revenue' => round($totalSaasRevenue, 2),
                'paid_expenses' => round($paidExpensesTotal, 2),
                'pending_expenses' => round($pendingExpensesTotal, 2),
                'recurring_monthly_salaries' => round($recurringMonthlySalaries, 2),
                'estimated_mrr' => round($estimatedMrr, 2),
                'estimated_arr' => round($estimatedMrr * 12, 2),
                'net_platform_profit' => round($totalSaasRevenue - $paidExpensesTotal, 2),
                'platform_wallet_balance' => (int) $this->resolvePlatformWallet($user)->balance,
                'clients_count' => (clone $schoolsQuery)->count(),
            ],
            'recent_transactions' => $recentTransactions,
        ], 200);
    }

    private function resolvePlatformWallet(User $actor): Wallet
    {
        $platformOwner = $actor->role === 'admin'
            ? $actor
            : (User::query()->where('role', 'admin')->first() ?? $actor);

        return Wallet::query()->firstOrCreate(
            ['user_id' => $platformOwner->id, 'school_id' => null],
            ['balance' => 0, 'auto_checkout' => true]
        );
    }

    private function debitPlatformWallet(int $amount, User $actor): void
    {
        if ($amount <= 0) {
            return;
        }
        $wallet = $this->resolvePlatformWallet($actor);
        $locked = Wallet::query()->lockForUpdate()->findOrFail($wallet->id);
        $locked->balance = (int) $locked->balance - $amount;
        $locked->save();
    }

    private function authorizeSuperAdminOnly(Request $request): User
    {
        $user = auth('api')->user() ?? $request->user();
        if (! $user instanceof User) {
            abort(401, 'Unauthorized');
        }
        if ($user->role !== 'admin') {
            abort(403, 'Only Niro super-administrators can perform this action.');
        }

        return $user;
    }

    private function authorizePlatformStaff(Request $request): User
    {
        $user = auth('api')->user() ?? $request->user();
        if (! $user instanceof User) {
            abort(401, 'Unauthorized');
        }

        if ($user->role === 'admin') {
            return $user;
        }

        $hasPlatformPerm = Permission::query()
            ->where('user_id', $user->id)
            ->whereNull('school_id')
            ->where('name', 'like', 'saas_%')
            ->exists();

        $hasAssignedSchools = NiroEmployeeSchool::query()
            ->where('employee_user_id', $user->id)
            ->exists();

        if ($user->role === 'employee' && ($hasPlatformPerm || $hasAssignedSchools)) {
            return $user;
        }

        abort(403, 'You are not authorized to access Niro platform operations.');
    }

    /**
     * Returns null for unrestricted super-admin, or array of assigned school IDs for Niro platform employees.
     *
     * @return array<int, string>|null
     */
    private function assignedSchoolIdsForUser(User $user): ?array
    {
        if ($user->role === 'admin') {
            return null;
        }

        return NiroEmployeeSchool::query()
            ->where('employee_user_id', $user->id)
            ->pluck('school_id')
            ->map(fn ($id) => (string) $id)
            ->values()
            ->all();
    }
}
