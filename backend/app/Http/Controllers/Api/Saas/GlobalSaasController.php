<?php

namespace App\Http\Controllers\Api\Saas;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Expense;
use App\Models\Group;
use App\Models\NiroEmployeeSchool;
use App\Models\Payout;
use App\Models\Permission;
use App\Models\Product;
use App\Models\School;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\Transaction;
use App\Models\User;
use App\Models\Wallet;
use App\Services\PayoutService;
use App\Services\TransactionLedgerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class GlobalSaasController extends Controller
{
    public function __construct(
        protected TransactionLedgerService $ledger,
        protected PayoutService $payouts
    ) {
    }

    public function overview(Request $request): JsonResponse
    {
        $user = $this->authorizePlatformReader($request);

        $data = $this->buildGlobalOverviewData($this->assignedSchoolIdsFor($user));

        return response()->json($data, 200);
    }

    public function recordSubscriptionPayment(Request $request): JsonResponse
    {
        $actor = $this->authorizeSubscriptionRecorder($request);

        $validated = $request->validate([
            'school_id' => ['required', 'uuid', 'exists:schools,id'],
            'amount' => ['required', 'numeric', 'gt:0'],
            'payment_method' => ['required', 'string', 'max:30'],
            'plan' => ['nullable', 'string', 'in:starter,pro,elearn,enterprise'],
            'billing_cycle' => ['nullable', 'string', 'in:monthly,yearly'],
            'applied_discount_percent' => ['nullable', 'integer', 'min:0', 'max:90'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $school = School::findOrFail($validated['school_id']);
        $assignedIds = $this->assignedSchoolIdsFor($actor);
        if (is_array($assignedIds) && ! in_array((string) $school->id, $assignedIds, true)) {
            abort(403, 'You are not assigned to manage this client school.');
        }

        $result = DB::transaction(function () use ($school, $validated, $actor) {
            $cycle = $validated['billing_cycle'] ?? ($school->billing_cycle ?: 'monthly');
            $startsAt = now();
            $endsAt = $cycle === 'yearly' ? $startsAt->copy()->addYear() : $startsAt->copy()->addMonth();

            if (! empty($validated['plan'])) {
                $school->plan = $validated['plan'];
            }
            $school->billing_cycle = $cycle;
            $school->subscription_starts_at = $startsAt;
            $school->subscription_ends_at = $endsAt;
            if (array_key_exists('applied_discount_percent', $validated)) {
                $school->applied_discount_percent = (int) $validated['applied_discount_percent'];
            }
            $school->save();

            // Credit Niro Platform Wallet (school_id = null on platform owner)
            $platformOwner = $actor->role === 'admin'
                ? $actor
                : (User::query()->where('role', 'admin')->first() ?? $actor);
            $platformWallet = Wallet::query()->firstOrCreate(
                ['user_id' => $platformOwner->id, 'school_id' => null],
                ['balance' => 0, 'auto_checkout' => true]
            );
            $lockedPw = Wallet::query()->lockForUpdate()->findOrFail($platformWallet->id);
            $lockedPw->balance = (int) $lockedPw->balance + (int) round((float) $validated['amount']);
            $lockedPw->save();

            $tx = $this->ledger->record([
                'school_id' => $school->id,
                'department_id' => null,
                'user_id' => $school->owner_id ?? $actor->id,
                'actor_id' => $actor->id,
                'direction' => 'in',
                'type' => 'saas_subscription',
                'payment_method' => $validated['payment_method'],
                'amount' => (float) $validated['amount'],
                'reference_type' => 'school',
                'reference_id' => $school->id,
                'notes' => $validated['notes'] ?? ('Niro SaaS ' . $cycle . ' subscription (' . $school->plan . ')'),
                'occurred_at' => now(),
            ]);

            if ($tx->department_id !== null) {
                $tx->forceFill(['department_id' => null])->save();
            }

            return [
                'transaction' => $tx->load([
                    'school:id,name,slug',
                    'actor:id,firstname,lastname,email',
                ]),
                'school' => $school->fresh(['owner:id,firstname,lastname,email']),
                'platform_wallet' => $lockedPw->fresh(),
            ];
        });

        return response()->json([
            'message' => 'Subscription payment recorded successfully.',
            'transaction' => $result['transaction'],
            'school' => $result['school'],
            'platform_wallet' => $result['platform_wallet'],
        ], 201);
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $user = $this->authorizePlatformReader($request);

        $data = $this->buildGlobalOverviewData($this->assignedSchoolIdsFor($user));
        $schools = $data['schools'] ?? [];

        $filename = 'niro-global-schools-overview-' . now()->format('Y-m-d') . '.csv';

        return response()->streamDownload(function () use ($schools): void {
            $handle = fopen('php://output', 'w');
            if ($handle === false) {
                return;
            }

            // UTF-8 BOM for Excel compatibility
            fwrite($handle, "\xEF\xBB\xBF");

            fputcsv($handle, [
                'School ID',
                'School Name',
                'Slug',
                'Plan',
                'Status',
                'Owner',
                'Departments',
                'Students',
                'Max Students',
                'Teachers',
                'Groups',
                'Dawarats',
                'Products',
                'Money In (DZD)',
                'Money Out (DZD)',
                'Expenses (DZD)',
                'Payouts Paid (DZD)',
                'Unpaid Payouts (DZD)',
                'Net Balance (DZD)',
            ]);

            foreach ($schools as $row) {
                $ownerName = $row['owner']
                    ? trim(($row['owner']['firstname'] ?? '') . ' ' . ($row['owner']['lastname'] ?? ''))
                    : '';

                fputcsv($handle, [
                    $row['id'],
                    $row['name'],
                    $row['slug'],
                    $row['plan'],
                    $row['status'],
                    $ownerName ?: ($row['owner']['email'] ?? ''),
                    $row['departments_count'],
                    $row['students_count'],
                    $row['max_students'],
                    $row['teachers_count'],
                    $row['groups_count'],
                    $row['dawarats_count'],
                    $row['products_count'],
                    number_format((float) $row['money_in'], 2, '.', ''),
                    number_format((float) $row['money_out'], 2, '.', ''),
                    number_format((float) $row['expenses_total'], 2, '.', ''),
                    number_format((float) $row['payouts_total'], 2, '.', ''),
                    number_format((float) $row['unpaid_payouts_total'], 2, '.', ''),
                    number_format((float) $row['net_balance'], 2, '.', ''),
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    private function buildGlobalOverviewData(?array $assignedSchoolIds = null): array
    {
        $schools = School::query()
            ->when(is_array($assignedSchoolIds), fn ($q) => $q->whereIn('id', $assignedSchoolIds))
            ->with(['owner:id,firstname,lastname,email'])
            ->orderBy('name')
            ->get();

        $departmentsCounts = Department::query()
            ->selectRaw('school_id, COUNT(*) as cnt')
            ->groupBy('school_id')
            ->pluck('cnt', 'school_id');

        $groupsCounts = Group::withoutGlobalScope('tenant')
            ->where('type', '!=', 'dawarat')
            ->selectRaw('school_id, COUNT(*) as cnt')
            ->groupBy('school_id')
            ->pluck('cnt', 'school_id');

        $dawaratsCounts = Group::withoutGlobalScope('tenant')
            ->where('type', 'dawarat')
            ->selectRaw('school_id, COUNT(*) as cnt')
            ->groupBy('school_id')
            ->pluck('cnt', 'school_id');

        $productsCounts = Product::withoutGlobalScope('tenant')
            ->selectRaw('school_id, COUNT(*) as cnt')
            ->groupBy('school_id')
            ->pluck('cnt', 'school_id');

        // Student & Teacher counts per school (combining users.school_id and school_user memberships)
        $studentRows = DB::table('students')
            ->join('users', 'users.id', '=', 'students.user_id')
            ->whereNull('users.deleted_at')
            ->select('students.id as student_id', 'users.id as user_id', 'users.school_id')
            ->get();

        $studentUserIds = $studentRows->pluck('user_id')->all();
        $studentMemberships = ! empty($studentUserIds)
            ? DB::table('school_user')->whereIn('user_id', $studentUserIds)->get(['user_id', 'school_id'])
            : collect();

        $schoolStudentSets = [];
        foreach ($studentRows as $sr) {
            if ($sr->school_id) {
                $schoolStudentSets[(string) $sr->school_id][(string) $sr->student_id] = true;
            }
        }
        $studentByUserId = $studentRows->keyBy('user_id');
        foreach ($studentMemberships as $sm) {
            $sr = $studentByUserId->get($sm->user_id);
            if ($sr && $sm->school_id) {
                $schoolStudentSets[(string) $sm->school_id][(string) $sr->student_id] = true;
            }
        }

        $teacherRows = DB::table('teachers')
            ->join('users', 'users.id', '=', 'teachers.user_id')
            ->whereNull('users.deleted_at')
            ->select('teachers.id as teacher_id', 'users.id as user_id', 'users.school_id')
            ->get();

        $teacherUserIds = $teacherRows->pluck('user_id')->all();
        $teacherMemberships = ! empty($teacherUserIds)
            ? DB::table('school_user')->whereIn('user_id', $teacherUserIds)->get(['user_id', 'school_id'])
            : collect();

        $schoolTeacherSets = [];
        foreach ($teacherRows as $tr) {
            if ($tr->school_id) {
                $schoolTeacherSets[(string) $tr->school_id][(string) $tr->teacher_id] = true;
            }
        }
        $teacherByUserId = $teacherRows->keyBy('user_id');
        foreach ($teacherMemberships as $tm) {
            $tr = $teacherByUserId->get($tm->user_id);
            if ($tr && $tm->school_id) {
                $schoolTeacherSets[(string) $tm->school_id][(string) $tr->teacher_id] = true;
            }
        }

        // Financial ledger aggregations per school (excluding platform saas_subscription entries)
        $txAggregates = Transaction::query()
            ->whereNotNull('school_id')
            ->where(function ($q) {
                $q->whereNull('type')->orWhere('type', '!=', 'saas_subscription');
            })
            ->selectRaw("school_id, COALESCE(direction, CASE WHEN amount < 0 THEN 'out' ELSE 'in' END) as dir, SUM(ABS(amount)) as total_amount")
            ->groupBy('school_id', 'dir')
            ->get();

        $moneyInBySchool = [];
        $moneyOutBySchool = [];
        foreach ($txAggregates as $agg) {
            $sid = (string) $agg->school_id;
            if ($agg->dir === 'out') {
                $moneyOutBySchool[$sid] = (float) ($moneyOutBySchool[$sid] ?? 0) + (float) $agg->total_amount;
            } else {
                $moneyInBySchool[$sid] = (float) ($moneyInBySchool[$sid] ?? 0) + (float) $agg->total_amount;
            }
        }

        $expensesBySchool = Expense::withoutGlobalScope('tenant')
            ->whereNotNull('school_id')
            ->selectRaw('school_id, SUM(total) as total_amount')
            ->groupBy('school_id')
            ->pluck('total_amount', 'school_id');

        $payoutsBySchool = Payout::withoutGlobalScope('tenant')
            ->whereNotNull('school_id')
            ->where('status', 'paid')
            ->selectRaw('school_id, SUM(payout_amount) as total_amount')
            ->groupBy('school_id')
            ->pluck('total_amount', 'school_id');

        $platformMoneyIn = 0.0;
        $platformMoneyOut = 0.0;
        $platformExpenses = 0.0;
        $platformPayouts = 0.0;

        $schoolRows = $schools->map(function (School $school) use (
            $departmentsCounts,
            $schoolStudentSets,
            $schoolTeacherSets,
            $groupsCounts,
            $dawaratsCounts,
            $productsCounts,
            $moneyInBySchool,
            $moneyOutBySchool,
            $expensesBySchool,
            $payoutsBySchool,
            &$platformMoneyIn,
            &$platformMoneyOut,
            &$platformExpenses,
            &$platformPayouts
        ): array {
            $sid = (string) $school->id;
            $moneyIn = round((float) ($moneyInBySchool[$sid] ?? 0), 2);
            $moneyOut = round((float) ($moneyOutBySchool[$sid] ?? 0), 2);
            $expensesTotal = round((float) ($expensesBySchool[$sid] ?? 0), 2);
            $payoutsTotal = round((float) ($payoutsBySchool[$sid] ?? 0), 2);

            $unpaidGroup = collect($this->payouts->previewGroupTeachers($sid))->sum('unpaid_balance');
            $unpaidDawarat = collect($this->payouts->previewDawaratTeachers($sid))->sum('unpaid_balance');
            $unpaidLibrary = collect($this->payouts->previewLibraryAuthors($sid))->sum('unpaid_balance');
            $unpaidPayouts = round((float) ($unpaidGroup + $unpaidDawarat + $unpaidLibrary), 2);

            $netBalance = round($moneyIn - $moneyOut, 2);

            $platformMoneyIn += $moneyIn;
            $platformMoneyOut += $moneyOut;
            $platformExpenses += $expensesTotal;
            $platformPayouts += $payoutsTotal;

            return [
                'id' => $school->id,
                'name' => $school->name,
                'slug' => $school->slug,
                'plan' => $school->plan,
                'billing_cycle' => $school->billing_cycle ?? 'monthly',
                'status' => $school->status,
                'max_departments' => (int) ($school->max_departments ?? 0),
                'max_students' => (int) ($school->max_students ?? 0),
                'departments_count' => (int) ($departmentsCounts[$sid] ?? 0),
                'students_count' => count($schoolStudentSets[$sid] ?? []),
                'teachers_count' => count($schoolTeacherSets[$sid] ?? []),
                'groups_count' => (int) ($groupsCounts[$sid] ?? 0),
                'dawarats_count' => (int) ($dawaratsCounts[$sid] ?? 0),
                'products_count' => (int) ($productsCounts[$sid] ?? 0),
                'money_in' => $moneyIn,
                'money_out' => $moneyOut,
                'expenses_total' => $expensesTotal,
                'payouts_total' => $payoutsTotal,
                'unpaid_payouts_total' => $unpaidPayouts,
                'net_balance' => $netBalance,
                'owner' => $school->owner ? [
                    'id' => $school->owner->id,
                    'firstname' => $school->owner->firstname,
                    'lastname' => $school->owner->lastname,
                    'email' => $school->owner->email,
                ] : null,
            ];
        })->values()->all();

        $saasRevenue = (float) Transaction::query()
            ->where('type', 'saas_subscription')
            ->where('direction', 'in')
            ->when(is_array($assignedSchoolIds), fn ($q) => $q->whereIn('school_id', $assignedSchoolIds))
            ->sum(DB::raw('ABS(amount)'));

        $saasTransactions = Transaction::query()
            ->with([
                'school:id,name,slug',
                'actor:id,firstname,lastname,email',
            ])
            ->where('type', 'saas_subscription')
            ->when(is_array($assignedSchoolIds), fn ($q) => $q->whereIn('school_id', $assignedSchoolIds))
            ->orderByDesc('occurred_at')
            ->orderByDesc('created_at')
            ->limit(50)
            ->get();

        $totals = [
            'total_schools' => $schools->count(),
            'active_schools' => $schools->where('status', 'active')->count(),
            'trial_schools' => $schools->where('status', 'trial')->count(),
            'pending_schools' => $schools->where('status', 'pending')->count(),
            'suspended_schools' => $schools->where('status', 'suspended')->count(),
            'rejected_schools' => $schools->where('status', 'rejected')->count(),
            'total_students' => is_array($assignedSchoolIds)
                ? (int) collect($schoolRows)->sum('students_count')
                : Student::query()->whereHas('user', fn ($q) => $q->whereNull('deleted_at'))->count(),
            'total_teachers' => is_array($assignedSchoolIds)
                ? (int) collect($schoolRows)->sum('teachers_count')
                : Teacher::query()->whereHas('user', fn ($q) => $q->whereNull('deleted_at'))->count(),
            'total_groups' => is_array($assignedSchoolIds)
                ? (int) collect($schoolRows)->sum('groups_count')
                : (int) Group::withoutGlobalScope('tenant')->where('type', '!=', 'dawarat')->count(),
            'total_dawarats' => is_array($assignedSchoolIds)
                ? (int) collect($schoolRows)->sum('dawarats_count')
                : (int) Group::withoutGlobalScope('tenant')->where('type', 'dawarat')->count(),
            'total_products' => is_array($assignedSchoolIds)
                ? (int) collect($schoolRows)->sum('products_count')
                : (int) Product::withoutGlobalScope('tenant')->count(),
            'platform_money_in' => round($platformMoneyIn, 2),
            'platform_money_out' => round($platformMoneyOut, 2),
            'platform_expenses' => round($platformExpenses, 2),
            'platform_payouts' => round($platformPayouts, 2),
            'platform_saas_revenue' => round($saasRevenue, 2),
            'platform_net' => round($platformMoneyIn - $platformMoneyOut, 2),
        ];

        return [
            'totals' => $totals,
            'schools' => $schoolRows,
            'saas_transactions' => $saasTransactions,
        ];
    }

    private function authorizeSubscriptionRecorder(Request $request): User
    {
        $user = auth('api')->user() ?? $request->user();
        if (! $user instanceof User) {
            abort(401, 'Unauthorized');
        }
        if ($user->role === 'admin') {
            return $user;
        }
        if (
            $user->role === 'employee'
            && Permission::query()
                ->where('user_id', $user->id)
                ->whereNull('school_id')
                ->where('name', 'saas_clients')
                ->exists()
        ) {
            return $user;
        }

        abort(403, 'Only Niro super-administrators or authorized account managers can record subscriptions.');
    }

    private function authorizeSuperAdmin(Request $request): User
    {
        $user = auth('api')->user() ?? $request->user();
        if (! $user instanceof User) {
            abort(401, 'Unauthorized');
        }

        if ($user->role !== 'admin') {
            abort(403, 'Only Niro super-administrators can access global SaaS management.');
        }

        return $user;
    }

    private function authorizePlatformReader(Request $request): User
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

        $hasAssigned = NiroEmployeeSchool::query()
            ->where('employee_user_id', $user->id)
            ->exists();

        if ($user->role === 'employee' && ($hasPlatformPerm || $hasAssigned)) {
            return $user;
        }

        abort(403, 'Only Niro super-administrators or assigned platform staff can access global SaaS management.');
    }

    private function assignedSchoolIdsFor(User $user): ?array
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
