<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Controller;
use App\Models\Checkout;
use App\Models\Department;
use App\Models\Expense;
use App\Models\Group;
use App\Models\Level;
use App\Models\Notification;
use App\Models\Payout;
use App\Models\Presence;
use App\Models\School;
use App\Models\Session;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\Transaction;
use App\Models\User;
use App\Services\PayoutService;
use App\Services\TenantContext;
use App\Services\TransactionLedgerService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PrincipalDeskController extends Controller
{
    public function __construct(
        protected PayoutService $payouts,
        protected TransactionLedgerService $ledger
    ) {
    }

    public function overview(Request $request): JsonResponse
    {
        $user = $this->authorizeDeskAccess($request);
        $school = $this->resolveSchool($request, $user);
        if (! $school) {
            abort(422, 'A school context is required.');
        }

        $validated = $request->validate([
            'date' => ['nullable', 'date'],
            'month' => ['nullable', 'regex:/^\d{4}-\d{2}$/'],
            'level_id' => ['nullable', 'string'],
            'department_id' => ['nullable', 'string'],
        ]);

        $selectedDate = ! empty($validated['date'])
            ? Carbon::parse($validated['date'])->startOfDay()
            : Carbon::today();
        $monthStr = $validated['month'] ?? $selectedDate->format('Y-m');
        $monthStart = Carbon::createFromFormat('Y-m', $monthStr)->startOfMonth();
        $monthEnd = $monthStart->copy()->endOfMonth();

        $tenant = app(TenantContext::class);
        $departmentId = ! empty($validated['department_id'])
            ? (string) $validated['department_id']
            : $tenant->departmentId();
        if ($departmentId === 'all') {
            $departmentId = null;
        }
        $levelId = ! empty($validated['level_id']) && $validated['level_id'] !== 'all'
            ? (string) $validated['level_id']
            : null;

        $school->load([
            'departments' => fn ($q) => $q->where('is_active', true)->orderBy('sort_order')->orderBy('created_at'),
        ]);

        $levels = Level::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->when($departmentId, fn ($q) => $q->where(fn ($d) => $d->where('department_id', $departmentId)->orWhereNull('department_id')))
            ->orderBy('education')
            ->orderBy('year')
            ->get(['id', 'education', 'specialty', 'year', 'department_id']);

        $groupsQuery = Group::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->where('type', '!=', 'dawarat')
            ->when($departmentId && $school->isDepartmentScoped('groups'), function ($q) use ($departmentId): void {
                $q->where(fn ($d) => $d->where('department_id', $departmentId)->orWhereNull('department_id'));
            })
            ->when($levelId, fn ($q) => $q->where('level_id', $levelId))
            ->with([
                'level' => fn ($q) => $q->withoutGlobalScope('tenant')->select(['id', 'education', 'specialty', 'year']),
                'teacher.user:id,firstname,lastname,email',
                'teacher.user.phone_numbers:id,user_id,value',
                'sessions.exceptions',
                'students.user:id,firstname,lastname,email',
                'students.user.phone_numbers:id,user_id,value',
            ])
            ->withCount('students')
            ->get();

        $allSchoolGroups = Group::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->when($departmentId && $school->isDepartmentScoped('groups'), function ($q) use ($departmentId): void {
                $q->where(fn ($d) => $d->where('department_id', $departmentId)->orWhereNull('department_id'));
            })
            ->with(['sessions.exceptions'])
            ->get(['id', 'type', 'department_id', 'level_id']);

        // Monthly calendar event counts per day
        $calendarDays = [];
        foreach ($allSchoolGroups as $g) {
            $isDawarat = $g->type === 'dawarat';
            foreach ($g->sessions as $session) {
                if (! $session->starts_at) {
                    continue;
                }
                foreach ($session->exceptions as $exc) {
                    if ($exc->date) {
                        $excDay = Carbon::parse($exc->date)->format('Y-m-d');
                        if ($excDay >= $monthStart->format('Y-m-d') && $excDay <= $monthEnd->format('Y-m-d')) {
                            $calendarDays[$excDay] ??= ['sessions' => 0, 'dawarats' => 0, 'exceptions' => 0];
                            $calendarDays[$excDay]['exceptions']++;
                        }
                    }
                }
                $occurrences = $this->expandOccurrences($session, $monthStart, $monthEnd);
                foreach ($occurrences as $occ) {
                    $dayKey = $occ['starts_at']->format('Y-m-d');
                    $calendarDays[$dayKey] ??= ['sessions' => 0, 'dawarats' => 0, 'exceptions' => 0];
                    if ($isDawarat) {
                        $calendarDays[$dayKey]['dawarats']++;
                    } else {
                        $calendarDays[$dayKey]['sessions']++;
                    }
                }
            }
        }
        ksort($calendarDays);

        // Selected day's sessions with active presence sheet + student roster
        $dayStart = $selectedDate->copy()->startOfDay();
        $dayEnd = $selectedDate->copy()->endOfDay();
        $dayPresencesByGroupSession = Presence::query()
            ->whereHas('group', fn ($q) => $q->withoutGlobalScope('tenant')->where('school_id', $school->id))
            ->whereDate('starts_at', $selectedDate->format('Y-m-d'))
            ->with(['students:id'])
            ->get()
            ->groupBy(fn (Presence $p) => $p->group_id . '|' . $p->session_id);

        $daySessions = [];
        foreach ($groupsQuery as $group) {
            $teacherName = trim(($group->teacher?->user?->firstname ?? '') . ' ' . ($group->teacher?->user?->lastname ?? ''));
            $levelLabel = trim(($group->level?->education ?? '') . ' ' . ($group->level?->year ?? '') . ' ' . ($group->level?->specialty ?? ''));

            foreach ($group->sessions as $session) {
                $occurrences = $this->expandOccurrences($session, $dayStart, $dayEnd);
                foreach ($occurrences as $occ) {
                    $lookupKey = $group->id . '|' . $session->id;
                    /** @var Presence|null $presence */
                    $presence = optional($dayPresencesByGroupSession->get($lookupKey))->first();
                    $markedStatus = [];
                    if ($presence) {
                        foreach ($presence->students as $ps) {
                            $markedStatus[$ps->id] = (string) ($ps->pivot->status ?? 'present');
                        }
                    }

                    $roster = $group->students->map(function (Student $st) use ($markedStatus, $school): array {
                        $wallet = $st->user?->walletForSchool($school->id);
                        return [
                            'student_id' => $st->id,
                            'user_id' => $st->user_id,
                            'name' => trim(($st->user?->firstname ?? '') . ' ' . ($st->user?->lastname ?? '')) ?: 'Student',
                            'phone' => $st->user?->phone_numbers?->first()?->value,
                            'debt' => (float) ($st->pivot->debt ?? 0),
                            'nb_session' => (int) ($st->pivot->nb_session ?? 0),
                            'status' => (string) ($st->pivot->status ?? 'active'),
                            'wallet_balance' => (int) ($wallet?->balance ?? 0),
                            'attendance_status' => $markedStatus[$st->id] ?? 'unmarked',
                        ];
                    })->values()->all();

                    $presentCount = collect($roster)->where('attendance_status', 'present')->count();

                    $daySessions[] = [
                        'occurrence_id' => $session->id . '@' . $occ['starts_at']->format('Y-m-d-Hi'),
                        'session_id' => $session->id,
                        'group_id' => $group->id,
                        'group_name' => $group->name,
                        'module' => $group->module,
                        'type' => $group->type,
                        'level_id' => $group->level_id,
                        'level_label' => $levelLabel,
                        'department_id' => $group->department_id,
                        'teacher_id' => $group->teacher_id,
                        'teacher_name' => $teacherName ?: '—',
                        'classroom' => $session->classroom,
                        'repeating' => $session->repeating,
                        'starts_at' => $occ['starts_at']->format('Y-m-d H:i'),
                        'ends_at' => $occ['ends_at']->format('Y-m-d H:i'),
                        'time_label' => $occ['starts_at']->format('H:i') . ' - ' . $occ['ends_at']->format('H:i'),
                        'capacity' => (int) $group->capacity,
                        'enrolled_count' => (int) ($group->students_count ?? count($roster)),
                        'presence_id' => $presence?->id,
                        'presence_status' => $presence?->status ?? 'not_started',
                        'present_count' => $presentCount,
                        'roster' => $roster,
                    ];
                }
            }
        }
        usort($daySessions, fn ($a, $b) => strcmp($a['starts_at'], $b['starts_at']));

        // Teachers operations & planned payouts summary
        $teacherPreviewById = collect($this->payouts->previewGroupTeachers($school->id, null, null, $departmentId))
            ->keyBy('recipient_teacher_id');

        $teachers = Teacher::query()
            ->whereHas('user', function ($q) use ($school): void {
                $q->where('users.school_id', $school->id)
                    ->orWhereExists(function ($p) use ($school): void {
                        $p->selectRaw('1')
                            ->from('school_user')
                            ->whereColumn('school_user.user_id', 'users.id')
                            ->where('school_user.school_id', $school->id);
                    });
            })
            ->with([
                'user:id,firstname,lastname,email',
                'user.phone_numbers:id,user_id,value',
                'groups' => fn ($q) => $q->withoutGlobalScope('tenant')
                    ->where('school_id', $school->id)
                    ->when($departmentId, fn ($d) => $d->where(fn ($sub) => $sub->where('department_id', $departmentId)->orWhereNull('department_id')))
                    ->with(['level', 'sessions.exceptions', 'presences']),
            ])
            ->get();

        $settledPayoutsByTeacher = Payout::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->where('category', 'group_teacher')
            ->orderByDesc('paid_at')
            ->get()
            ->groupBy('recipient_teacher_id');

        $teacherRows = $teachers->map(function (Teacher $t) use ($teacherPreviewById, $settledPayoutsByTeacher): array {
            $preview = $teacherPreviewById->get($t->id, []);
            $groups = $t->groups ?? collect();
            $sessionsList = [];
            $exceptionsCount = 0;
            $conductedCount = 0;

            foreach ($groups as $g) {
                $conductedCount += $g->presences->where('status', '!=', 'canceled')->count();
                foreach ($g->sessions as $s) {
                    $exceptionsCount += $s->exceptions->count();
                    $sessionsList[] = [
                        'session_id' => $s->id,
                        'group_id' => $g->id,
                        'group_name' => $g->name,
                        'module' => $g->module,
                        'classroom' => $s->classroom,
                        'status' => $s->status,
                        'repeating' => $s->repeating,
                        'starts_at' => (string) $s->starts_at,
                        'ends_at' => (string) $s->ends_at,
                        'exceptions_count' => $s->exceptions->count(),
                        'recent_exceptions' => $s->exceptions->take(3)->map(fn ($ex) => (string) $ex->date)->values()->all(),
                    ];
                }
            }

            $history = ($settledPayoutsByTeacher->get($t->id) ?? collect())->take(8)->map(fn (Payout $p): array => [
                'id' => $p->id,
                'reference_code' => $p->reference_code,
                'payout_amount' => (float) $p->payout_amount,
                'payment_method' => $p->payment_method,
                'status' => $p->status,
                'paid_at' => optional($p->paid_at)->toIso8601String(),
                'period_month' => $p->period_month,
            ])->values()->all();

            $name = trim(($t->user?->firstname ?? '') . ' ' . ($t->user?->lastname ?? '')) ?: 'Teacher';

            return [
                'id' => $t->id,
                'user_id' => $t->user_id,
                'name' => $name,
                'email' => $t->user?->email,
                'phone' => $t->user?->phone_numbers?->first()?->value,
                'modules' => $t->modules,
                'percentage' => (float) $t->percentage,
                'groups_count' => $groups->count(),
                'sessions_total' => count($sessionsList),
                'sessions_conducted' => $conductedCount,
                'exceptions_count' => $exceptionsCount,
                'earned_total' => (float) ($preview['earned_total'] ?? 0),
                'already_paid' => (float) ($preview['already_paid'] ?? 0),
                'planned_next_payout' => (float) ($preview['unpaid_balance'] ?? 0),
                'recipient_key' => $preview['recipient_key'] ?? ('teacher:' . $t->id),
                'unpaid_items' => $preview['unpaid_items'] ?? [],
                'sessions' => $sessionsList,
                'recent_payouts' => $history,
            ];
        })->values()->all();

        // Today's Expenses (Employee own total vs Admin/Owner global department total)
        $isGlobalRole = $this->isSchoolManagerOrAdmin($user, $school->id);
        $expenseDateStr = $selectedDate->format('Y-m-d');

        $globalExpensesQuery = Expense::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->whereDate(DB::raw('COALESCE(date, created_at)'), $expenseDateStr)
            ->when($departmentId, fn ($q) => $q->where('department_id', $departmentId));

        $employeeExpensesQuery = Expense::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->where('user_id', $user->id)
            ->whereDate(DB::raw('COALESCE(date, created_at)'), $expenseDateStr)
            ->when($departmentId, fn ($q) => $q->where('department_id', $departmentId));

        $globalTotalToday = (float) (clone $globalExpensesQuery)->sum('total');
        $employeeTotalToday = (float) (clone $employeeExpensesQuery)->sum('total');
        $displayExpensesTotal = $isGlobalRole ? $globalTotalToday : $employeeTotalToday;

        $recentExpenses = (clone ($isGlobalRole ? $globalExpensesQuery : $employeeExpensesQuery))
            ->with(['department:id,name', 'user:id,firstname,lastname'])
            ->orderByDesc('created_at')
            ->limit(8)
            ->get();

        $cashInToday = (float) Transaction::query()
            ->where('school_id', $school->id)
            ->where('direction', 'in')
            ->where('amount', '>', 0)
            ->whereDate(DB::raw('COALESCE(occurred_at, created_at)'), $expenseDateStr)
            ->when($departmentId, fn ($q) => $q->where('department_id', $departmentId))
            ->sum('amount');

        $permissions = $this->effectivePermissions($user, $school);

        return response()->json([
            'school' => [
                'id' => $school->id,
                'name' => $school->name,
                'slug' => $school->slug,
                'module_scopes' => $school->moduleScopes(),
                'departments' => $school->departments,
            ],
            'permissions' => $permissions,
            'is_manager' => $isGlobalRole,
            'levels' => $levels,
            'calendar_days' => $calendarDays,
            'day_sessions' => $daySessions,
            'teachers' => $teacherRows,
            'today_expenses' => [
                'date' => $expenseDateStr,
                'scope' => $isGlobalRole ? 'school_department' : 'employee',
                'employee_total' => round($employeeTotalToday, 2),
                'global_department_total' => round($globalTotalToday, 2),
                'display_total' => round($displayExpensesTotal, 2),
                'count' => $recentExpenses->count(),
                'recent' => $recentExpenses,
            ],
            'daily_kpis' => [
                'sessions_today' => count($daySessions),
                'present_today' => collect($daySessions)->sum('present_count'),
                'cash_in_today' => round($cashInToday, 2),
                'expenses_today' => round($displayExpensesTotal, 2),
            ],
        ], 200);
    }

    public function studentSummary(Request $request, string $studentId): JsonResponse
    {
        $user = $this->authorizeDeskAccess($request);
        $school = $this->resolveSchool($request, $user);
        if (! $school) {
            abort(422, 'A school context is required.');
        }

        $student = Student::with(['user.phone_numbers', 'level'])->find($studentId);
        if (! $student) {
            // Also allow passing user_id seamlessly from Users list
            $student = Student::with(['user.phone_numbers', 'level'])
                ->where('user_id', $studentId)
                ->firstOrFail();
        }

        if (! $student->user || ! $student->user->belongsToSchool($school->id)) {
            abort(403, 'Student does not belong to this school.');
        }

        $wallet = $this->ledger->schoolWalletForUser($student->user, $school->id);

        $groups = $student->groups()
            ->withoutGlobalScope('tenant')
            ->where('groups.school_id', $school->id)
            ->with([
                'level' => fn ($q) => $q->withoutGlobalScope('tenant'),
                'teacher.user:id,firstname,lastname',
            ])
            ->get();

        $checkouts = Checkout::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->where('student_id', $student->id)
            ->with(['group' => fn ($q) => $q->withoutGlobalScope('tenant')->select(['id', 'name', 'module', 'type'])])
            ->orderByDesc('month')
            ->orderByDesc('created_at')
            ->get();

        $presences = $student->presences()
            ->whereHas('group', fn ($q) => $q->withoutGlobalScope('tenant')->where('school_id', $school->id))
            ->with(['group' => fn ($q) => $q->withoutGlobalScope('tenant')->select(['id', 'name', 'module'])])
            ->orderByDesc('presences.starts_at')
            ->limit(40)
            ->get();

        $presenceByGroup = $presences->groupBy('group_id');

        $groupRows = $groups->map(function (Group $g) use ($presenceByGroup): array {
            $gPres = $presenceByGroup->get($g->id, collect());
            $present = $gPres->filter(fn ($p) => ($p->pivot->status ?? '') === 'present')->count();
            $total = $gPres->count();
            $debt = (float) ($g->pivot->debt ?? 0);

            return [
                'id' => $g->id,
                'name' => $g->name,
                'module' => $g->module,
                'type' => $g->type,
                'price_per_month' => (float) $g->price_per_month,
                'nb_session' => (int) $g->nb_session,
                'current_month' => (int) $g->current_month,
                'current_nb_session' => (int) $g->current_nb_session,
                'teacher_name' => trim(($g->teacher?->user?->firstname ?? '') . ' ' . ($g->teacher?->user?->lastname ?? '')) ?: '—',
                'level_label' => trim(($g->level?->education ?? '') . ' ' . ($g->level?->year ?? '') . ' ' . ($g->level?->specialty ?? '')),
                'status' => (string) ($g->pivot->status ?? 'active'),
                'debt' => $debt,
                'nb_session_left' => (int) ($g->pivot->nb_session ?? 0),
                'attendance_present' => $present,
                'attendance_total' => $total,
                'payment_status' => $debt > 0 ? 'in_debt' : 'paid',
            ];
        })->values()->all();

        $monthlyPayments = $checkouts
            ->groupBy('month')
            ->map(function ($rows, $month): array {
                $totalPrice = (float) $rows->sum(fn ($c) => max(0, (float) $c->price - (float) $c->discount));
                $paid = (float) $rows->sum('paid_price');
                $due = max(0.0, $totalPrice - $paid);
                return [
                    'month' => (int) $month,
                    'groups_count' => $rows->count(),
                    'total_due' => round($totalPrice, 2),
                    'total_paid' => round($paid, 2),
                    'remaining' => round($due, 2),
                    'status' => $due <= 0 ? 'paid' : ($paid > 0 ? 'partial' : 'pending'),
                ];
            })
            ->sortByDesc('month')
            ->values()
            ->all();

        $totalPaid = round((float) $checkouts->sum('paid_price'), 2);
        $totalDebt = round((float) collect($groupRows)->sum('debt'), 2);
        $checkoutUnpaid = round((float) $checkouts->sum(fn ($c) => max(0, (float) $c->price - (float) $c->discount - (float) $c->paid_price)), 2);
        $effectiveDebt = max($totalDebt, $checkoutUnpaid);

        return response()->json([
            'student' => [
                'id' => $student->id,
                'user_id' => $student->user_id,
                'firstname' => $student->user->firstname,
                'lastname' => $student->user->lastname,
                'email' => $student->user->email,
                'phone' => $student->user->phone_numbers->first()?->value,
                'gender' => $student->user->gender,
                'level_id' => $student->level_id,
                'level_label' => trim(($student->level?->education ?? '') . ' ' . ($student->level?->year ?? '') . ' ' . ($student->level?->specialty ?? '')),
            ],
            'wallet' => [
                'id' => $wallet->id,
                'balance' => (int) $wallet->balance,
                'auto_checkout' => (bool) $wallet->auto_checkout,
            ],
            'payment_summary' => [
                'total_paid' => $totalPaid,
                'total_debt' => $effectiveDebt,
                'status' => $effectiveDebt <= 0 ? 'paid' : ($totalPaid > 0 ? 'partial' : 'in_debt'),
            ],
            'groups' => $groupRows,
            'monthly_payments' => $monthlyPayments,
            'checkouts' => $checkouts->map(fn (Checkout $c): array => [
                'id' => $c->id,
                'month' => (int) $c->month,
                'group_id' => $c->group_id,
                'group_name' => $c->group?->name ?: ($c->group?->module ?: '—'),
                'price' => (float) $c->price,
                'discount' => (float) $c->discount,
                'paid_price' => (float) $c->paid_price,
                'remaining' => round(max(0, (float) $c->price - (float) $c->discount - (float) $c->paid_price), 2),
                'status' => $c->status,
                'payment_method' => $c->payment_method ?: 'cash',
                'pay_date' => $c->pay_date ? Carbon::parse($c->pay_date)->toIso8601String() : null,
                'created_at' => optional($c->created_at)->toIso8601String(),
            ])->values()->all(),
            'recent_presences' => $presences->take(20)->map(fn (Presence $p): array => [
                'id' => $p->id,
                'group_id' => $p->group_id,
                'group_name' => $p->group?->name ?: ($p->group?->module ?: '—'),
                'month' => $p->month,
                'session_number' => $p->session_number,
                'starts_at' => $p->starts_at,
                'status' => (string) ($p->pivot->status ?? 'absent'),
            ])->values()->all(),
        ], 200);
    }

    public function notifyTeacher(Request $request, string $teacherId): JsonResponse
    {
        $user = $this->authorizeDeskAccess($request);
        $school = $this->resolveSchool($request, $user);
        if (! $school) {
            abort(422, 'A school context is required.');
        }

        $teacher = Teacher::with('user')->findOrFail($teacherId);
        if (! $teacher->user || ! $teacher->user->belongsToSchool($school->id)) {
            abort(403, 'Selected teacher does not belong to this school.');
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'content' => ['required', 'string', 'max:1000'],
            'type' => ['nullable', 'string', 'max:40'],
        ]);

        $notification = Notification::create([
            'user_id' => $teacher->user->id,
            'title' => $validated['title'],
            'content' => $validated['content'],
            'type' => $validated['type'] ?? 'schedule_change',
            'displayed' => false,
        ]);

        return response()->json([
            'message' => 'Teacher notification sent.',
            'notification' => $notification,
        ], 201);
    }

    /**
     * Expand session schedule occurrences between $rangeStart and $rangeEnd excluding cancelled exception dates.
     *
     * @return array<int, array{starts_at: Carbon, ends_at: Carbon}>
     */
    private function expandOccurrences(Session $session, Carbon $rangeStart, Carbon $rangeEnd): array
    {
        if (! $session->starts_at || ! $session->ends_at) {
            return [];
        }

        $sessionStart = Carbon::parse($session->starts_at);
        $sessionEnd = Carbon::parse($session->ends_at);
        $durationSec = max(0, $sessionEnd->getTimestamp() - $sessionStart->getTimestamp());
        $repeating = strtolower((string) ($session->repeating ?: 'weekly'));

        $exceptionDates = $session->exceptions
            ->map(fn ($e) => Carbon::parse($e->date)->format('Y-m-d'))
            ->flip();

        if ($rangeStart->greaterThan($rangeEnd) || $sessionStart->greaterThan($rangeEnd)) {
            return [];
        }

        $out = [];

        if (! in_array($repeating, ['daily', 'weekly', 'monthly'], true)) {
            if ($sessionStart->betweenIncluded($rangeStart, $rangeEnd) && ! $exceptionDates->has($sessionStart->format('Y-m-d'))) {
                $out[] = ['starts_at' => $sessionStart->copy(), 'ends_at' => $sessionStart->copy()->addSeconds($durationSec)];
            }
            return $out;
        }

        $cursor = $sessionStart->copy();
        while ($cursor->lessThan($rangeStart)) {
            if ($repeating === 'daily') {
                $cursor->addDay();
            } elseif ($repeating === 'weekly') {
                $cursor->addWeek();
            } else {
                $cursor->addMonth();
            }
        }

        $guard = 0;
        while ($cursor->lessThanOrEqualTo($rangeEnd) && $guard < 60) {
            $guard++;
            if (! $exceptionDates->has($cursor->format('Y-m-d'))) {
                $out[] = [
                    'starts_at' => $cursor->copy(),
                    'ends_at' => $cursor->copy()->addSeconds($durationSec),
                ];
            }
            if ($repeating === 'daily') {
                $cursor->addDay();
            } elseif ($repeating === 'weekly') {
                $cursor->addWeek();
            } else {
                $cursor->addMonth();
            }
        }

        return $out;
    }

    private function authorizeDeskAccess(Request $request): User
    {
        $user = auth('api')->user() ?? $request->user();
        if (! $user instanceof User) {
            abort(401, 'Unauthorized');
        }

        if (! in_array($user->role, ['admin', 'owner', 'employee'], true)) {
            abort(403, 'You are not authorized to open the Principal Desk.');
        }

        return $user;
    }

    private function resolveSchool(Request $request, User $user): ?School
    {
        $tenant = app(TenantContext::class);
        if ($tenant->hasSchool()) {
            return $tenant->school();
        }

        if ($user->school_id) {
            return School::find($user->school_id);
        }

        return null;
    }

    private function isSchoolManagerOrAdmin(User $user, string $schoolId): bool
    {
        if (in_array($user->role, ['admin', 'owner'], true)) {
            return true;
        }

        if (School::query()->whereKey($schoolId)->where('owner_id', $user->id)->exists()) {
            return true;
        }

        return DB::table('school_user')
            ->where('school_id', $schoolId)
            ->where('user_id', $user->id)
            ->whereIn('role', ['owner', 'admin'])
            ->exists();
    }

    private function effectivePermissions(User $user, School $school): array
    {
        if ($this->isSchoolManagerOrAdmin($user, $school->id)) {
            return ['*'];
        }

        return $user->permissions()
            ->where(function ($q) use ($school, $user): void {
                $q->where('permissions.school_id', $school->id);
                if ((string) $user->school_id === (string) $school->id) {
                    $q->orWhereNull('permissions.school_id');
                }
            })
            ->pluck('name')
            ->values()
            ->all();
    }
}
