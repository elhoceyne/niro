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
        $this->authorizePlatformPermission($request, 'saas_plans');
        $plans = NiroSubscriptionPlan::query()
            ->orderBy('sort_order')
            ->orderBy('monthly_price')
            ->get();

        return response()->json(['data' => $plans], 200);
    }

    public function storePlan(Request $request): JsonResponse
    {
        $this->authorizePlatformPermission($request, 'saas_plans');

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
        $this->authorizePlatformPermission($request, 'saas_plans');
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

    public function deletePlan(Request $request, string $id): JsonResponse
    {
        $this->authorizePlatformPermission($request, 'saas_plans');
        $plan = NiroSubscriptionPlan::findOrFail($id);

        if (School::query()->where('plan', $plan->code)->exists()) {
            abort(422, "Cannot delete plan '{$plan->name}' while client schools are assigned to it.");
        }

        $plan->delete();

        return response()->json(['message' => 'Plan deleted successfully.'], 200);
    }

    public function employees(Request $request): JsonResponse
    {
        $this->authorizePlatformPermission($request, 'saas_employees');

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
        $actor = $this->authorizePlatformPermission($request, 'saas_employees');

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
                'address' => '',
                'birthdate' => $validated['birthdate'] ?? '1992-01-01',
                'birthplace' => $validated['birthplace'] ?? 'Algiers',
                'school_id' => null,
            ]);
            $user->forceFill(['email_verified_at' => now()])->save();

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
        $actor = $this->authorizePlatformPermission($request, 'saas_employees');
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
        $this->authorizePlatformPermission($request, 'saas_expenses');

        $expenses = NiroSystemExpense::query()
            ->with(['employee:id,firstname,lastname,email', 'recorder:id,firstname,lastname'])
            ->orderByDesc('due_date')
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['data' => $expenses], 200);
    }

    public function storeExpense(Request $request): JsonResponse
    {
        $actor = $this->authorizePlatformPermission($request, 'saas_expenses');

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
        $actor = $this->authorizePlatformPermission($request, 'saas_expenses');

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

    public function updateExpense(Request $request, string $id): JsonResponse
    {
        $this->authorizePlatformPermission($request, 'saas_expenses');
        $expense = NiroSystemExpense::findOrFail($id);
        if ($expense->status === 'paid') {
            abort(422, 'Paid expenses cannot be modified.');
        }

        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'category' => ['sometimes', 'nullable', 'string', 'in:salary,infrastructure,marketing,legal,operations,other'],
            'recurrence' => ['sometimes', 'nullable', 'string', 'in:one_time,monthly,yearly'],
            'amount' => ['sometimes', 'required', 'integer', 'gt:0'],
            'due_date' => ['sometimes', 'required', 'date'],
            'employee_user_id' => ['sometimes', 'nullable', 'uuid', 'exists:users,id'],
            'payment_method' => ['sometimes', 'nullable', 'string', 'max:30'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ]);

        if (array_key_exists('due_date', $validated)) {
            $validated['due_date'] = Carbon::parse($validated['due_date'])->toDateString();
        }
        $expense->update($validated);

        return response()->json([
            'expense' => $expense->fresh(['employee:id,firstname,lastname,email', 'recorder:id,firstname,lastname']),
        ], 200);
    }

    public function deleteExpense(Request $request, string $id): JsonResponse
    {
        $this->authorizePlatformPermission($request, 'saas_expenses');
        $expense = NiroSystemExpense::findOrFail($id);
        if ($expense->status === 'paid') {
            abort(422, 'Paid expenses cannot be deleted cleanly from audit history.');
        }

        $expense->delete();

        return response()->json(['message' => 'Pending expense deleted.'], 200);
    }

    public function walletAdjust(Request $request): JsonResponse
    {
        $actor = $this->authorizePlatformPermission($request, 'saas_financials');

        $validated = $request->validate([
            'direction' => ['required', 'string', 'in:in,out'],
            'amount' => ['required', 'integer', 'gt:0'],
            'payment_method' => ['nullable', 'string', 'max:30'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $res = DB::transaction(function () use ($actor, $validated) {
            $wallet = $this->resolvePlatformWallet($actor);
            $locked = Wallet::query()->lockForUpdate()->findOrFail($wallet->id);
            $amount = (int) $validated['amount'];
            $dir = (string) $validated['direction'];

            if ($dir === 'out' && (int) $locked->balance < $amount) {
                abort(422, 'Insufficient Niro platform wallet balance for withdrawal.');
            }

            $locked->balance = $dir === 'in'
                ? (int) $locked->balance + $amount
                : (int) $locked->balance - $amount;
            $locked->save();

            $tx = $this->ledger->record([
                'school_id' => null,
                'department_id' => null,
                'user_id' => $actor->id,
                'actor_id' => $actor->id,
                'direction' => $dir,
                'type' => $dir === 'in' ? 'platform_wallet_deposit' : 'platform_wallet_withdrawal',
                'payment_method' => $validated['payment_method'] ?? 'bank_transfer',
                'amount' => $amount,
                'reference_type' => 'wallet',
                'reference_id' => $locked->id,
                'notes' => trim((string) ($validated['notes'] ?? ($dir === 'in' ? 'Platform capital deposit' : 'Platform wallet withdrawal'))),
                'occurred_at' => now(),
            ]);
            if ($tx->school_id !== null || $tx->department_id !== null) {
                $tx->forceFill(['school_id' => null, 'department_id' => null])->save();
            }

            return [
                'wallet' => $locked->fresh(),
                'transaction' => $tx->fresh(['actor:id,firstname,lastname,email']),
            ];
        });

        return response()->json($res, 201);
    }

    public function clients(Request $request): JsonResponse
    {
        $user = $this->authorizePlatformPermission($request, 'saas_clients', 'saas_financials');
        $assignedSchoolIds = $this->assignedSchoolIdsForUser($user);

        $schools = School::query()
            ->with('owner:id,firstname,lastname,email')
            ->withCount(['departments', 'members'])
            ->when(is_array($assignedSchoolIds), fn ($q) => $q->whereIn('id', $assignedSchoolIds))
            ->orderBy('name')
            ->get();

        $revBySchool = Transaction::query()
            ->where('type', 'saas_subscription')
            ->where('direction', 'in')
            ->when(is_array($assignedSchoolIds), fn ($q) => $q->whereIn('school_id', $assignedSchoolIds))
            ->selectRaw('school_id, SUM(ABS(amount)) as total_amount')
            ->groupBy('school_id')
            ->pluck('total_amount', 'school_id');

        $rows = $schools->map(fn (School $s): array => [
            'id' => $s->id,
            'name' => $s->name,
            'slug' => $s->slug,
            'plan' => $s->plan,
            'billing_cycle' => $s->billing_cycle ?? 'monthly',
            'status' => $s->status,
            'max_departments' => (int) ($s->max_departments ?? 1),
            'max_students' => (int) ($s->max_students ?? 100),
            'departments_count' => (int) ($s->departments_count ?? 0),
            'applied_discount_percent' => (int) ($s->applied_discount_percent ?? 0),
            'subscription_starts_at' => optional($s->subscription_starts_at)->toDateString(),
            'subscription_ends_at' => optional($s->subscription_ends_at)->toDateString(),
            'saas_revenue_collected' => round((float) ($revBySchool[$s->id] ?? 0), 2),
            'owner' => $s->owner ? [
                'id' => $s->owner->id,
                'firstname' => $s->owner->firstname,
                'lastname' => $s->owner->lastname,
                'email' => $s->owner->email,
            ] : null,
        ])->values()->all();

        return response()->json([
            'scope' => is_array($assignedSchoolIds) ? 'assigned_clients' : 'global',
            'data' => $rows,
        ], 200);
    }

    public function financials(Request $request): JsonResponse
    {
        $user = $this->authorizePlatformPermission($request, 'saas_financials', 'saas_clients');
        $assignedSchoolIds = $this->assignedSchoolIdsForUser($user);
        $canViewExpenses = $user->role === 'admin' || $this->hasPlatformPermission($user, 'saas_expenses');

        $saasRevenueQuery = Transaction::query()
            ->where('type', 'saas_subscription')
            ->where('direction', 'in')
            ->when(is_array($assignedSchoolIds), fn ($q) => $q->whereIn('school_id', $assignedSchoolIds));

        $totalSaasRevenue = (float) (clone $saasRevenueQuery)->sum(DB::raw('ABS(amount)'));

        $paidExpensesTotal = $canViewExpenses
            ? (float) NiroSystemExpense::query()->where('status', 'paid')->sum('amount')
            : 0.0;

        $pendingExpensesTotal = $canViewExpenses
            ? (float) NiroSystemExpense::query()->where('status', 'pending')->sum('amount')
            : 0.0;

        $recurringMonthlySalaries = $canViewExpenses
            ? (float) NiroSystemExpense::query()
                ->where('category', 'salary')
                ->where('recurrence', 'monthly')
                ->sum('amount')
            : 0.0;

        $schoolsQuery = School::query()
            ->when(is_array($assignedSchoolIds), fn ($q) => $q->whereIn('id', $assignedSchoolIds));
        $scopedSchools = (clone $schoolsQuery)->get(['id', 'plan', 'status']);

        $plansMap = NiroSubscriptionPlan::query()->pluck('monthly_price', 'code');
        $estimatedMrr = (float) $scopedSchools
            ->where('status', 'active')
            ->sum(fn (School $s) => (float) ($plansMap[strtolower((string) $s->plan)] ?? 0));

        $allowedTxTypes = $canViewExpenses
            ? ['saas_subscription', 'niro_expense', 'platform_wallet_deposit', 'platform_wallet_withdrawal']
            : ['saas_subscription'];

        $recentTransactions = Transaction::query()
            ->with(['school:id,name,slug', 'actor:id,firstname,lastname,email'])
            ->whereIn('type', $allowedTxTypes)
            ->when(is_array($assignedSchoolIds), function ($q) use ($assignedSchoolIds, $canViewExpenses): void {
                $q->where(function ($sub) use ($assignedSchoolIds, $canViewExpenses): void {
                    $sub->whereIn('school_id', $assignedSchoolIds);
                    if ($canViewExpenses) {
                        $sub->orWhereNull('school_id');
                    }
                });
            })
            ->orderByDesc('occurred_at')
            ->orderByDesc('created_at')
            ->limit(40)
            ->get();

        $revByMonth = (clone $saasRevenueQuery)
            ->where('occurred_at', '>=', now()->subMonths(5)->startOfMonth())
            ->get(['amount', 'occurred_at', 'created_at'])
            ->groupBy(fn (Transaction $t) => Carbon::parse($t->occurred_at ?? $t->created_at)->format('Y-m'));

        $expByMonth = $canViewExpenses
            ? NiroSystemExpense::query()
                ->where('status', 'paid')
                ->where('paid_at', '>=', now()->subMonths(5)->startOfMonth())
                ->get(['amount', 'paid_at'])
                ->groupBy(fn (NiroSystemExpense $e) => Carbon::parse($e->paid_at)->format('Y-m'))
            : collect();

        $monthlyCashflow = [];
        for ($i = 5; $i >= 0; $i--) {
            $cursor = now()->subMonths($i)->startOfMonth();
            $ym = $cursor->format('Y-m');
            $rev = round((float) ($revByMonth->get($ym)?->sum(fn ($t) => abs((float) $t->amount)) ?? 0), 2);
            $exp = round((float) ($expByMonth->get($ym)?->sum('amount') ?? 0), 2);
            $monthlyCashflow[] = [
                'month' => $ym,
                'label' => $cursor->format('M Y'),
                'revenue' => $rev,
                'expenses' => $exp,
                'net' => round($rev - $exp, 2),
            ];
        }

        $revBySchoolId = (clone $saasRevenueQuery)
            ->get(['school_id', 'amount'])
            ->groupBy('school_id');

        $planStats = [];
        foreach ($scopedSchools as $sc) {
            $planCode = strtolower((string) ($sc->plan ?: 'starter'));
            if (! isset($planStats[$planCode])) {
                $planStats[$planCode] = [
                    'plan' => $planCode,
                    'schools_count' => 0,
                    'mrr' => 0.0,
                    'collected' => 0.0,
                ];
            }
            $planStats[$planCode]['schools_count'] += 1;
            if (strtolower((string) $sc->status) === 'active') {
                $planStats[$planCode]['mrr'] += (float) ($plansMap[$planCode] ?? 0);
            }
            $planStats[$planCode]['collected'] += (float) ($revBySchoolId->get($sc->id)?->sum(fn ($t) => abs((float) $t->amount)) ?? 0);
        }

        $expenseByCategory = $canViewExpenses
            ? NiroSystemExpense::query()
                ->selectRaw('category, SUM(amount) as total')
                ->groupBy('category')
                ->get()
                ->map(fn ($r): array => ['category' => $r->category, 'total' => round((float) $r->total, 2)])
                ->values()
                ->all()
            : [];

        $clientsByStatus = $scopedSchools
            ->groupBy(fn (School $s) => strtolower((string) ($s->status ?: 'active')))
            ->map(fn ($group, $status): array => ['status' => $status, 'count' => $group->count()])
            ->values()
            ->all();

        $platformWalletBalance = ($user->role === 'admin' || $this->hasPlatformPermission($user, 'saas_financials'))
            ? (int) $this->resolvePlatformWallet($user)->balance
            : 0;

        return response()->json([
            'scope' => is_array($assignedSchoolIds) ? 'assigned_clients' : 'global',
            'assigned_school_ids' => $assignedSchoolIds,
            'permissions' => $this->platformPermissionsFor($user),
            'summary' => [
                'saas_revenue' => round($totalSaasRevenue, 2),
                'paid_expenses' => round($paidExpensesTotal, 2),
                'pending_expenses' => round($pendingExpensesTotal, 2),
                'recurring_monthly_salaries' => round($recurringMonthlySalaries, 2),
                'estimated_mrr' => round($estimatedMrr, 2),
                'estimated_arr' => round($estimatedMrr * 12, 2),
                'net_platform_profit' => round($totalSaasRevenue - $paidExpensesTotal, 2),
                'platform_wallet_balance' => $platformWalletBalance,
                'clients_count' => $scopedSchools->count(),
            ],
            'charts' => [
                'monthly_cashflow' => $monthlyCashflow,
                'revenue_by_plan' => array_values($planStats),
                'expense_by_category' => $expenseByCategory,
                'clients_by_status' => $clientsByStatus,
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

    private function platformPermissionsFor(User $user): array
    {
        if ($user->role === 'admin') {
            return ['*'];
        }

        return Permission::query()
            ->where('user_id', $user->id)
            ->whereNull('school_id')
            ->where('name', 'like', 'saas_%')
            ->pluck('name')
            ->values()
            ->all();
    }

    private function hasPlatformPermission(User $user, string ...$anyOfPermissions): bool
    {
        if ($user->role === 'admin') {
            return true;
        }
        if ($anyOfPermissions === []) {
            return false;
        }

        return Permission::query()
            ->where('user_id', $user->id)
            ->whereNull('school_id')
            ->whereIn('name', $anyOfPermissions)
            ->exists();
    }

    private function authorizePlatformPermission(Request $request, string ...$requiredPerms): User
    {
        $user = $this->authorizePlatformStaff($request);
        if ($user->role === 'admin' || $requiredPerms === []) {
            return $user;
        }

        if (! $this->hasPlatformPermission($user, ...$requiredPerms)) {
            abort(403, 'You lack the required Niro platform permission.');
        }

        return $user;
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
