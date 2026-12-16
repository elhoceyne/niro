<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Controller;
use App\Models\Checkout;
use App\Models\Expense;
use App\Models\FeeInscription;
use App\Models\Group;
use App\Models\Level;
use App\Models\School;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\Teacher;
use App\Models\User;
use App\Services\TenantContext;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class FinancialController extends Controller
{
    public function overview(Request $request)
    {
        $this->authorizeFinancialAccess();
        $request->validate([
            'starts_at' => 'nullable|date',
            'ends_at' => 'nullable|date',
            'type' => 'nullable|string',
            'period' => 'nullable|string|in:all,1h,day,week,10days,month,year',
            'grouping' => 'nullable|string|in:all,1h,day,week,month',
        ]);

        $userId = $this->resolveUserId($request);
        $period = $request->query('period');
        $grouping = (string) ($request->query('grouping') ?: 'all');
        [$startsAt, $endsAt] = $this->resolveDateRange($request, $period);
        $type = $request->query('type') ?: $this->mapPeriodToRegisterType($period);

        return response()->json([
            'dashboard' => $this->getDashboardStats($userId),
            'transactions' => $this->getTransactionReceipts($userId, $startsAt, $endsAt, $grouping),
            'checkouts' => $this->getCheckoutStats($startsAt, $endsAt, $grouping),
            'students' => $this->getStudentStats(),
            'employee_registers' => $this->getRegisterPerEmployee($type, $startsAt, $endsAt),
            'inscription_fees' => $this->getFeeStats($startsAt, $endsAt, $grouping),
            'expenses' => $this->getExpenseStats($startsAt, $endsAt, $grouping),
            'employees' => $this->getEmployeeStats($startsAt, $endsAt),
        ], 200);
    }

    public function all_per_employee(Request $request)
    {
        $this->authorizeFinancialAccess();
        $request->validate([
            'starts_at' => 'nullable|date',
            'ends_at' => 'nullable|date',
            'search' => 'nullable|string',
        ]);

        $startsAt = $request->input('starts_at') ? Carbon::parse($request->input('starts_at')) : null;
        $endsAt = $request->input('ends_at') ? Carbon::parse($request->input('ends_at')) : null;
        $search = trim((string) $request->query('search', ''));

        $users = User::with($this->employeeReceiptRelations($startsAt, $endsAt))
            ->when($search !== '', function ($query) use ($search) {
                $tokens = preg_split('/\s+/', $search, -1, PREG_SPLIT_NO_EMPTY) ?: [$search];
                foreach ($tokens as $token) {
                    $query->where(function ($sub) use ($token) {
                        $sub->where('firstname', 'like', "%{$token}%")
                            ->orWhere('lastname', 'like', "%{$token}%")
                            ->orWhere('email', 'like', "%{$token}%");
                    });
                }
            })
            ->get();

        $data = [];
        foreach ($users as $user) {
            $entry = $this->formatEmployeeReceiptsEntry($user);
            if ($entry !== null) {
                $data[] = $entry;
            }
        }

        return response()->json($data, 200);
    }

    public function get_employee_receipts(Request $request)
    {
        $this->authorizeFinancialAccess();
        $request->validate([
            'starts_at' => 'nullable|date',
            'ends_at' => 'nullable|date',
        ]);

        $startsAt = $request->input('starts_at') ? Carbon::parse($request->input('starts_at')) : null;
        $endsAt = $request->input('ends_at') ? Carbon::parse($request->input('ends_at')) : null;

        $user = User::with($this->employeeReceiptRelations($startsAt, $endsAt))
            ->findOrFail($this->resolveUserId($request));

        $data = [];
        $entry = $this->formatEmployeeReceiptsEntry($user);
        if ($entry !== null) {
            $data[] = $entry;
        }

        return response()->json($data, 200);
    }

    public function paid_sessions(Request $request)
    {
        $this->authorizeFinancialAccess();
        $request->validate([
            'starts_at' => 'nullable|date',
            'ends_at' => 'nullable|date',
        ]);

        $startsAt = $request->input('starts_at') ? Carbon::parse($request->input('starts_at')) : null;
        $endsAt = $request->input('ends_at') ? Carbon::parse($request->input('ends_at')) : null;

        $user = User::with([
            'employee_receipts' => function ($query) use ($startsAt, $endsAt) {
                if ($startsAt) {
                    $query->where('created_at', '>=', $startsAt);
                }
                if ($endsAt) {
                    $query->where('created_at', '<=', $endsAt);
                }
                $query->where('type', 'sessions');
            },
            'employee_receipts.user',
            'employee_receipts.services',
        ])->findOrFail($this->resolveUserId($request));

        return response()->json($user->employee_receipts, 200);
    }

    public function transactions(Request $request)
    {
        $this->authorizeFinancialAccess();
        $request->validate([
            'starts_at' => 'nullable|date',
            'ends_at' => 'nullable|date',
        ]);

        $startsAt = $request->input('starts_at') ? Carbon::parse($request->input('starts_at')) : null;
        $endsAt = $request->input('ends_at') ? Carbon::parse($request->input('ends_at')) : null;

        $data = $this->getTransactionReceipts($this->resolveUserId($request), $startsAt, $endsAt);

        return response()->json($data, 200);
    }

    public function checkouts()
    {
        $this->authorizeFinancialAccess();

        return response()->json($this->getCheckoutStats(), 200);
    }

    public function register_per_employee(Request $request)
    {
        $this->authorizeFinancialAccess();
        $request->validate([
            'type' => 'nullable|string',
        ]);

        $type = $request->query('type');

        return response()->json($this->getRegisterPerEmployee($type), 200);
    }

    public function employee(Request $request)
    {
        $this->authorizeFinancialAccess();
        $request->validate([
            'type' => 'nullable|string',
        ]);

        return response()->json($this->getEmployeeStats(), 200);
    }

    public function expense()
    {
        $this->authorizeFinancialAccess();

        return response()->json($this->getExpenseStats(), 200);
    }

    public function fees()
    {
        $this->authorizeFinancialAccess();

        return response()->json($this->getFeeStats(), 200);
    }

    public function students()
    {
        $this->authorizeFinancialAccess();

        return response()->json($this->getStudentStats(), 200);
    }

    public function stats(Request $request)
    {
        $this->authorizeFinancialAccess();

        return response()->json($this->getDashboardStats($this->resolveUserId($request)), 200);
    }

    protected function authorizeFinancialAccess(): void
    {
        $user = auth('api')->user() ?? request()->user();
        if (! $user instanceof User) {
            abort(401, 'Unauthorized');
        }

        if ($user->role === 'admin') {
            return;
        }

        $schoolId = app(TenantContext::class)->schoolId() ?: $user->school_id;

        if ($schoolId) {
            if (School::query()->whereKey($schoolId)->where('owner_id', $user->id)->exists()) {
                return;
            }

            $isSchoolAdminOrOwner = DB::table('school_user')
                ->where('school_id', $schoolId)
                ->where('user_id', $user->id)
                ->whereIn('role', ['owner', 'admin'])
                ->exists();

            if ($isSchoolAdminOrOwner) {
                return;
            }
        } elseif ($user->role === 'owner' && School::query()->where('owner_id', $user->id)->exists()) {
            return;
        }

        if ($user->role === 'employee') {
            $hasPermission = $user->permissions()
                ->whereIn('name', ['statistics', 'financials'])
                ->when($schoolId, function ($q) use ($schoolId, $user): void {
                    $q->where(function ($sub) use ($schoolId, $user): void {
                        $sub->where('school_id', $schoolId);
                        if ((string) $user->school_id === (string) $schoolId) {
                            $sub->orWhereNull('school_id');
                        }
                    });
                })
                ->exists();

            if ($hasPermission) {
                return;
            }
        }

        abort(403, 'You are not authorized to access financial statistics.');
    }

    /**
     * @return array{0: ?Carbon, 1: ?Carbon}
     */
    protected function resolveDateRange(Request $request, ?string $period): array
    {
        $startsAt = $request->input('starts_at') ? Carbon::parse($request->input('starts_at')) : null;
        $endsAt = $request->input('ends_at') ? Carbon::parse($request->input('ends_at')) : null;

        if (! $startsAt && $period && $period !== 'all') {
            $now = Carbon::now();
            $startsAt = match ($period) {
                '1h' => $now->copy()->subHour(),
                'day' => $now->copy()->subDay(),
                'week' => $now->copy()->subWeek(),
                '10days' => $now->copy()->subDays(10),
                'month' => $now->copy()->subMonth(),
                'year' => $now->copy()->subYear(),
                default => null,
            };
        }

        return [$startsAt, $endsAt];
    }

    protected function mapPeriodToRegisterType(?string $period): ?string
    {
        return match ($period) {
            'day', 'month', 'year' => $period,
            default => null,
        };
    }

    protected function formatBucketKey(Carbon $dt, string $grouping): string
    {
        return match ($grouping) {
            '1h' => $dt->format('Y-m-d H:00'),
            'day' => $dt->format('Y-m-d'),
            'week' => $dt->copy()->startOfWeek()->format('Y-m-d'),
            'month' => $dt->format('Y-m'),
            default => $dt->format('Y-m-d H:i'),
        };
    }

    protected function resolveUserId(Request $request): string|int|null
    {
        return $request->input('user.id') ?? auth('api')->id();
    }

    protected function employeeReceiptRelations(?Carbon $startsAt, ?Carbon $endsAt): array
    {
        return [
            'profile_picture',
            'employee_receipts' => function ($query) use ($startsAt, $endsAt) {
                if ($startsAt) {
                    $query->where('created_at', '>=', $startsAt);
                }
                if ($endsAt) {
                    $query->where('created_at', '<=', $endsAt);
                }
            },
            'employee_receipts.user',
            'employee_receipts.services',
            'receipts' => function ($query) use ($startsAt, $endsAt) {
                if ($startsAt) {
                    $query->where('created_at', '>=', $startsAt);
                }
                if ($endsAt) {
                    $query->where('created_at', '<=', $endsAt);
                }
            },
            'receipts.user',
            'receipts.services',
            'expenses' => function ($query) use ($startsAt, $endsAt) {
                if ($startsAt) {
                    $query->where('date', '>=', $startsAt);
                }
                if ($endsAt) {
                    $query->where('date', '<=', $endsAt);
                }
            },
        ];
    }

    protected function formatEmployeeReceiptsEntry(User $user): ?array
    {
        $employeeReceiptsByType = $user->employee_receipts->groupBy('type');

        $positiveReceipts = $employeeReceiptsByType->filter(function ($value, $key) {
            return in_array($key, ['debt', 'sessions', 'fee_inscription', 'deposit'], true);
        })->flatten();

        $negativeReceipts = $employeeReceiptsByType->get('withdraw', collect());

        $cumulativePrice = $positiveReceipts->sum('total') - $user->expenses->sum('total') - $negativeReceipts->sum('total');

        if ($cumulativePrice == 0) {
            return null;
        }

        return [
            'user' => $user,
            'cumulative_price' => $cumulativePrice,
            'receipts' => $user->receipts,
            'expenses' => $user->expenses,
            'employee_receipts' => [
                'debt' => $employeeReceiptsByType->get('debt', collect())->values(),
                'sessions' => $employeeReceiptsByType->get('sessions', collect())->values(),
                'fee_inscription' => $employeeReceiptsByType->get('fee_inscription', collect())->values(),
                'withdraw' => $employeeReceiptsByType->get('withdraw', collect())->values(),
                'deposit' => $employeeReceiptsByType->get('deposit', collect())->values(),
            ],
        ];
    }

    protected function formatEmployeeSummaryUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => trim(($user->firstname ?? '') . ' ' . ($user->lastname ?? '')),
            'firstname' => $user->firstname,
            'lastname' => $user->lastname,
            'email' => $user->email,
            'role' => $user->role,
            'gender' => $user->gender,
        ];
    }

    protected function getTransactionReceipts(string|int|null $userId, ?Carbon $startsAt = null, ?Carbon $endsAt = null, string $grouping = 'all'): Collection
    {
        $user = User::with([
            'employee_receipts' => function ($query) use ($startsAt, $endsAt) {
                if ($startsAt) {
                    $query->where('created_at', '>=', $startsAt);
                }
                if ($endsAt) {
                    $query->where('created_at', '<=', $endsAt);
                }
                $query->where(function ($q) {
                    $q->where('type', 'deposit')->orWhere('type', 'withdraw');
                })->orderBy('created_at', 'asc');
            },
            'employee_receipts.user',
            'employee_receipts.services',
        ])->findOrFail($userId);

        $receipts = $user->employee_receipts;

        if ($grouping !== 'all') {
            return $receipts
                ->groupBy(fn ($receipt) => $this->formatBucketKey(Carbon::parse($receipt->created_at), $grouping))
                ->sortKeys()
                ->map(function (Collection $bucketReceipts, string $bucketLabel) {
                    $bucketTotal = $bucketReceipts->sum(function ($r) {
                        return $r->type === 'withdraw' ? -abs((float) $r->total) : (float) $r->total;
                    });

                    return [
                        'date' => $bucketLabel,
                        'name' => $bucketLabel,
                        'total' => $bucketTotal,
                        'type' => $bucketTotal >= 0 ? 'deposit' : 'withdraw',
                        'count' => $bucketReceipts->count(),
                        'created_at' => $bucketReceipts->first()?->created_at,
                    ];
                })
                ->values();
        }

        return $receipts->map(function ($receipt) {
            $formattedDate = $receipt->created_at
                ? Carbon::parse($receipt->created_at)->format('Y-m-d H:i')
                : '';
            $userName = trim(($receipt->user?->firstname ?? '') . ' ' . ($receipt->user?->lastname ?? ''));
            $signedTotal = $receipt->type === 'withdraw'
                ? -abs((float) $receipt->total)
                : (float) $receipt->total;

            $receipt->total = $signedTotal;
            $receipt->setAttribute('date', $formattedDate);
            $receipt->setAttribute('name', $userName !== '' ? "{$userName} ({$formattedDate})" : $formattedDate);

            return $receipt;
        })->values();
    }

    protected function getCheckoutStats(?Carbon $startsAt = null, ?Carbon $endsAt = null, string $grouping = 'all'): array
    {
        $baseQuery = Checkout::query()
            ->when($startsAt, fn ($q) => $q->whereRaw('COALESCE(pay_date, created_at) >= ?', [$startsAt->toDateTimeString()]))
            ->when($endsAt, fn ($q) => $q->whereRaw('COALESCE(pay_date, created_at) <= ?', [$endsAt->toDateTimeString()]));

        if ($grouping !== 'all') {
            $rows = $baseQuery
                ->get(['price', 'discount', 'paid_price', 'pay_date', 'created_at'])
                ->groupBy(fn ($row) => $this->formatBucketKey(Carbon::parse($row->pay_date ?? $row->created_at), $grouping))
                ->sortKeys();

            $stats = [];
            $paid = [];
            $notPaid = [];

            foreach ($rows as $bucket => $groupRows) {
                $totalPrice = $groupRows->sum(fn ($r) => (float) $r->price - (float) $r->discount);
                $paidPrice = $groupRows->sum(fn ($r) => (float) $r->paid_price);
                $notPaidPrice = $groupRows->sum(fn ($r) => (float) $r->price - (float) $r->discount - (float) $r->paid_price);

                $stats[] = ['date' => $bucket, 'pay_date' => $bucket, 'total_price' => $totalPrice];
                $paid[] = ['date' => $bucket, 'pay_date' => $bucket, 'total_price' => $paidPrice];
                $notPaid[] = ['date' => $bucket, 'pay_date' => $bucket, 'total_price' => $notPaidPrice];
            }

            return [
                'stats' => $stats,
                'paid' => $paid,
                'not_paid' => $notPaid,
            ];
        }

        $rows = $baseQuery->selectRaw(
            'pay_date, SUM(price - discount) as total_price, SUM(paid_price) as paid_price, SUM(price - discount - paid_price) as not_paid_price'
        )
            ->groupBy('pay_date')
            ->orderBy('pay_date', 'asc')
            ->get();

        $stats = [];
        $paid = [];
        $notPaid = [];

        foreach ($rows as $row) {
            $stats[] = [
                'date' => $row->pay_date,
                'pay_date' => $row->pay_date,
                'total_price' => $row->total_price,
            ];
            $paid[] = [
                'date' => $row->pay_date,
                'pay_date' => $row->pay_date,
                'total_price' => $row->paid_price,
            ];
            $notPaid[] = [
                'date' => $row->pay_date,
                'pay_date' => $row->pay_date,
                'total_price' => $row->not_paid_price,
            ];
        }

        return [
            'stats' => $stats,
            'paid' => $paid,
            'not_paid' => $notPaid,
        ];
    }

    protected function getRegisterPerEmployee(?string $type = null, ?Carbon $startsAt = null, ?Carbon $endsAt = null): array
    {
        $now = Carbon::now();

        $users = User::with([
            'employee_receipts' => function ($query) use ($type, $now, $startsAt, $endsAt) {
                if ($startsAt || $endsAt) {
                    if ($startsAt) {
                        $query->where('created_at', '>=', $startsAt);
                    }
                    if ($endsAt) {
                        $query->where('created_at', '<=', $endsAt);
                    }
                } elseif ($type === 'day') {
                    $query->whereDate('created_at', $now);
                } elseif ($type === 'month') {
                    $query->whereMonth('created_at', $now->month)
                        ->whereYear('created_at', $now->year);
                } elseif ($type === 'year') {
                    $query->whereYear('created_at', $now->year);
                }
            },
            'expenses' => function ($query) use ($type, $now, $startsAt, $endsAt) {
                if ($startsAt || $endsAt) {
                    if ($startsAt) {
                        $query->where('date', '>=', $startsAt);
                    }
                    if ($endsAt) {
                        $query->where('date', '<=', $endsAt);
                    }
                } elseif ($type === 'day') {
                    $query->whereDate('date', $now);
                } elseif ($type === 'month') {
                    $query->whereMonth('date', $now->month)
                        ->whereYear('date', $now->year);
                } elseif ($type === 'year') {
                    $query->whereYear('date', $now->year);
                }
            },
        ])->get();

        $data = [];

        foreach ($users as $user) {
            $total = $user->employee_receipts->sum(function ($receipt) {
                return $receipt->total - ($receipt->discount ?? 0);
            }) - $user->expenses->sum('total');

            if ($total != 0) {
                $data[] = [
                    'user' => $this->formatEmployeeSummaryUser($user),
                    'total' => $total,
                ];
            }
        }

        return $data;
    }

    protected function getEmployeeStats(?Carbon $startsAt = null, ?Carbon $endsAt = null): array
    {
        $users = User::with([
            'employee_receipts' => function ($query) use ($startsAt, $endsAt) {
                $query->select('id', 'employee_id', 'type', 'total', 'created_at');
                if ($startsAt) {
                    $query->where('created_at', '>=', $startsAt);
                }
                if ($endsAt) {
                    $query->where('created_at', '<=', $endsAt);
                }
            },
            'expenses' => function ($query) use ($startsAt, $endsAt) {
                $query->select('id', 'user_id', 'total', 'date');
                if ($startsAt) {
                    $query->where('date', '>=', $startsAt);
                }
                if ($endsAt) {
                    $query->where('date', '<=', $endsAt);
                }
            },
        ])->get();

        $data = [
            'employees' => [],
        ];

        foreach ($users as $user) {
            $totalCheckoutsPaid = $user->employee_receipts->where('type', 'debt')->sum('total');
            $totalPaidSessions = $user->employee_receipts->where('type', 'sessions')->sum('total');
            $totalExpenses = $user->expenses->sum('total');
            $totalPaidInscriptionFees = $user->employee_receipts->where('type', 'inscription fee')->sum('total');

            if ($totalCheckoutsPaid != 0 || $totalExpenses != 0 || $totalPaidInscriptionFees != 0) {
                $data['employees'][] = [
                    'user' => $this->formatEmployeeSummaryUser($user),
                    'checkouts_paid' => $totalCheckoutsPaid,
                    'expenses' => -$totalExpenses,
                    'fees_paid' => $totalPaidInscriptionFees,
                    'paid_sessions' => $totalPaidSessions,
                ];
            }
        }

        $totalCheckoutsNotPaid = Checkout::query()
            ->when($startsAt, fn ($q) => $q->whereRaw('COALESCE(pay_date, created_at) >= ?', [$startsAt->toDateTimeString()]))
            ->when($endsAt, fn ($q) => $q->whereRaw('COALESCE(pay_date, created_at) <= ?', [$endsAt->toDateTimeString()]))
            ->selectRaw('SUM(price - discount - paid_price) as total')
            ->value('total');
        $totalFeeInscriptionsNotPaid = FeeInscription::query()
            ->where('paid', false)
            ->when($startsAt, fn ($q) => $q->whereRaw('COALESCE(date, created_at) >= ?', [$startsAt->toDateTimeString()]))
            ->when($endsAt, fn ($q) => $q->whereRaw('COALESCE(date, created_at) <= ?', [$endsAt->toDateTimeString()]))
            ->sum('total');

        $data['checkouts_not_paid'] = -($totalCheckoutsNotPaid ?? 0);
        $data['fees_not_paid'] = -($totalFeeInscriptionsNotPaid ?? 0);

        return $data;
    }

    protected function getExpenseStats(?Carbon $startsAt = null, ?Carbon $endsAt = null, string $grouping = 'all'): array
    {
        $baseQuery = Expense::query()
            ->when($startsAt, fn ($q) => $q->whereRaw('COALESCE(date, created_at) >= ?', [$startsAt->toDateTimeString()]))
            ->when($endsAt, fn ($q) => $q->whereRaw('COALESCE(date, created_at) <= ?', [$endsAt->toDateTimeString()]));

        if ($grouping !== 'all') {
            $expenses = $baseQuery
                ->get(['date', 'created_at', 'total'])
                ->groupBy(fn ($row) => $this->formatBucketKey(Carbon::parse($row->date ?? $row->created_at), $grouping))
                ->sortKeys()
                ->map(fn (Collection $groupRows, string $bucket) => [
                    'date' => $bucket,
                    'total_price' => $groupRows->sum('total'),
                ])
                ->values();

            return [
                'expenses' => $expenses,
            ];
        }

        $expenses = $baseQuery->selectRaw('date, SUM(total) as total_price')
            ->groupBy('date')
            ->orderBy('date', 'asc')
            ->get();

        return [
            'expenses' => $expenses,
        ];
    }

    protected function getFeeStats(?Carbon $startsAt = null, ?Carbon $endsAt = null, string $grouping = 'all'): array
    {
        $baseQuery = FeeInscription::query()
            ->when($startsAt, fn ($q) => $q->whereRaw('COALESCE(date, created_at) >= ?', [$startsAt->toDateTimeString()]))
            ->when($endsAt, fn ($q) => $q->whereRaw('COALESCE(date, created_at) <= ?', [$endsAt->toDateTimeString()]));

        if ($grouping !== 'all') {
            $rows = $baseQuery
                ->get(['date', 'created_at', 'total', 'paid'])
                ->groupBy(fn ($row) => $this->formatBucketKey(Carbon::parse($row->date ?? $row->created_at), $grouping))
                ->sortKeys();

            $total = [];
            $paid = [];
            $notPaid = [];

            foreach ($rows as $bucket => $groupRows) {
                $total[] = [
                    'date' => $bucket,
                    'total_price' => $groupRows->sum('total'),
                ];
                $paidRows = $groupRows->filter(fn ($r) => (bool) $r->paid);
                if ($paidRows->isNotEmpty()) {
                    $paid[] = [
                        'date' => $bucket,
                        'total_price' => $paidRows->sum('total'),
                    ];
                }
                $unpaidRows = $groupRows->filter(fn ($r) => ! (bool) $r->paid);
                if ($unpaidRows->isNotEmpty()) {
                    $notPaid[] = [
                        'date' => $bucket,
                        'total_price' => $unpaidRows->sum('total'),
                    ];
                }
            }

            return [
                'total' => $total,
                'paid' => $paid,
                'not_paid' => $notPaid,
            ];
        }

        $rows = $baseQuery->selectRaw(
            'date, SUM(total) as total_price, '
            . 'SUM(CASE WHEN paid = true THEN total ELSE 0 END) as paid_price, '
            . 'SUM(CASE WHEN paid = false THEN total ELSE 0 END) as not_paid_price, '
            . 'SUM(CASE WHEN paid = true THEN 1 ELSE 0 END) as paid_count, '
            . 'SUM(CASE WHEN paid = false THEN 1 ELSE 0 END) as not_paid_count'
        )
            ->groupBy('date')
            ->orderBy('date', 'asc')
            ->get();

        $total = [];
        $paid = [];
        $notPaid = [];

        foreach ($rows as $row) {
            $total[] = [
                'date' => $row->date,
                'total_price' => $row->total_price,
            ];
            if ((int) $row->paid_count > 0) {
                $paid[] = [
                    'date' => $row->date,
                    'total_price' => $row->paid_price,
                ];
            }
            if ((int) $row->not_paid_count > 0) {
                $notPaid[] = [
                    'date' => $row->date,
                    'total_price' => $row->not_paid_price,
                ];
            }
        }

        return [
            'total' => $total,
            'paid' => $paid,
            'not_paid' => $notPaid,
        ];
    }

    protected function getStudentStats(): array
    {
        $checkoutCounts = DB::table('group_student')
            ->selectRaw(
                'COUNT(DISTINCT CASE WHEN debt = 0 THEN student_id END) as paid_checkouts, '
                . 'COUNT(DISTINCT CASE WHEN debt > 0 THEN student_id END) as not_paid_checkouts'
            )
            ->first();

        $feeCounts = FeeInscription::selectRaw(
            'COUNT(DISTINCT CASE WHEN paid = true THEN student_id END) as paid_fees, '
            . 'COUNT(DISTINCT CASE WHEN paid = false THEN student_id END) as not_paid_fees'
        )->first();

        return [
            'paid_checkouts' => (int) ($checkoutCounts->paid_checkouts ?? 0),
            'not_paid_checkouts' => (int) ($checkoutCounts->not_paid_checkouts ?? 0),
            'paid_fees' => (int) ($feeCounts->paid_fees ?? 0),
            'not_paid_fees' => (int) ($feeCounts->not_paid_fees ?? 0),
        ];
    }

    protected function getDashboardStats(string|int|null $userId): array
    {
        return [
            'financials' => User::findOrFail($userId)->wallet,
            'levels' => Level::count(),
            'users' => User::count(),
            'students' => Student::count(),
            'parents' => Supervisor::count(),
            'teachers' => Teacher::count(),
            'groups' => Group::whereNot('type', 'dawarat')->count(),
        ];
    }
}
