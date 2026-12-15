<?php

namespace App\Services;

use App\Models\Checkout;
use App\Models\ELearnCourseEnrollment;
use App\Models\Group;
use App\Models\Order;
use App\Models\Payout;
use App\Models\PayoutItem;
use App\Models\Presence;
use App\Models\Session;
use App\Models\Teacher;
use App\Models\Ticket;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PayoutService
{
    public function __construct(
        protected TransactionLedgerService $ledger
    ) {
    }

    public function computeCheckoutTeacherShare(Checkout $checkout, ?Group $group = null, ?string $schoolId = null): float
    {
        $group ??= $checkout->group;
        $exclusionStatus = (string) ($checkout->exclusion_status ?? 'none');
        if (in_array($exclusionStatus, ['teacher_excluded', 'both_excluded'], true)) {
            return 0.0;
        }

        $cutType = $checkout->teacher_cut_type ?: ($group?->teacher_cut_type ?: 'percentage');

        if ($cutType === 'fixed') {
            $fixedAmount = (float) ($checkout->teacher_fixed_cut ?? $group?->teacher_fixed_cut ?? 0);
            if ($group && $group->teacher_fixed_scope === 'per_session') {
                $sessionsCount = Presence::query()
                    ->where('group_id', $group->id)
                    ->where('month', $checkout->month)
                    ->where('status', '!=', 'canceled')
                    ->where('type', '!=', 'free')
                    ->where(function ($q): void {
                        $q->whereNull('session_category')
                            ->orWhereIn('session_category', ['paid', 'early_reschedule', 'recovery_teacher_absence']);
                    })
                    ->count();
                // Apportion per-session fee cleanly on the first checkout row of that month or fallback to 1 share
                $monthCheckoutCount = Checkout::withoutGlobalScope('tenant')
                    ->where('group_id', $group->id)
                    ->where('month', $checkout->month)
                    ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                    ->where('paid_price', '>', 0)
                    ->count();

                $totalMonthTeacherDue = $fixedAmount * max(1, $sessionsCount);
                return round($totalMonthTeacherDue / max(1, $monthCheckoutCount), 2);
            }

            // Default fixed per-month split across paid student checkouts or flat amount
            $monthCheckoutCount = $group
                ? Checkout::withoutGlobalScope('tenant')
                    ->where('group_id', $group->id)
                    ->where('month', $checkout->month)
                    ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                    ->where('paid_price', '>', 0)
                    ->count()
                : 1;

            return round($fixedAmount / max(1, $monthCheckoutCount), 2);
        }

        $pct = (float) ($checkout->teacher_percentage ?? $group?->percentage ?? 0);
        $gross = (float) $checkout->paid_price;
        $discount = (float) ($checkout->discount ?? 0);
        $bearer = (string) ($checkout->discount_bearer ?: 'both');

        if ($exclusionStatus === 'client_excluded' || $bearer === 'school') {
            return round((($gross + $discount) * $pct) / 100, 2);
        }

        if ($bearer === 'teacher') {
            $baseShare = (($gross + $discount) * $pct) / 100;
            return round(max(0.0, $baseShare - $discount), 2);
        }

        return round(($gross * $pct) / 100, 2);
    }

    public function previewGroupTeachers(
        string $schoolId,
        ?string $teacherId = null,
        ?int $month = null,
        ?string $departmentId = null,
        bool $onlyPassedPeriods = false
    ): array {
        $allCheckouts = Checkout::withoutGlobalScope('tenant')
            ->with(['group.teacher.user', 'student.user'])
            ->where('school_id', $schoolId)
            ->when($month, fn ($q) => $q->where('month', $month))
            ->whereHas('group', function ($q) use ($schoolId, $teacherId, $departmentId, $onlyPassedPeriods): void {
                $q->where('type', '!=', 'dawarat')
                    ->where('school_id', $schoolId);
                if ($teacherId) {
                    $q->where('teacher_id', $teacherId);
                }
                if ($departmentId) {
                    $q->where(function ($d) use ($departmentId): void {
                        $d->where('department_id', $departmentId)->orWhereNull('department_id');
                    });
                }
                if ($onlyPassedPeriods) {
                    $q->whereColumn('checkouts.month', '<', 'groups.current_month');
                }
            })
            ->orderBy('created_at', 'desc')
            ->get();

        // Map student enrollment status per (group_id, student_id)
        $pivotStatuses = DB::table('group_student')
            ->whereIn('group_id', $allCheckouts->pluck('group_id')->unique()->filter())
            ->get(['group_id', 'student_id', 'status'])
            ->mapWithKeys(fn ($row) => [$row->group_id . '|' . $row->student_id => (string) ($row->status ?: 'active')])
            ->all();

        $settledIds = PayoutItem::query()
            ->where('school_id', $schoolId)
            ->where('source_type', 'checkout')
            ->pluck('payout_amount', 'source_id')
            ->all();

        $recipients = [];
        $fixedBuckets = [];

        foreach ($allCheckouts as $checkout) {
            $group = $checkout->group;
            $teacher = $group?->teacher;
            if (! $teacher) {
                continue;
            }
            $recipientKey = 'teacher:' . $teacher->id;
            if (! isset($recipients[$recipientKey])) {
                $recipients[$recipientKey] = [
                    'recipient_key' => $recipientKey,
                    'recipient_type' => 'teacher',
                    'recipient_teacher_id' => $teacher->id,
                    'recipient_name' => trim(($teacher->user?->firstname ?? '') . ' ' . ($teacher->user?->lastname ?? '')) ?: 'Teacher',
                    'department_id' => $group?->department_id,
                    'earned_total' => 0.0,
                    'already_paid' => 0.0,
                    'unpaid_balance' => 0.0,
                    'passed_unpaid_balance' => 0.0,
                    'in_progress_balance' => 0.0,
                    'gross_collected' => 0.0,
                    'case_breakdown' => [
                        'paid_full' => 0,
                        'partial' => 0,
                        'discounted' => 0,
                        'client_excluded' => 0,
                        'teacher_excluded' => 0,
                        'both_excluded' => 0,
                        'stopped_full' => 0,
                        'stopped_partial' => 0,
                        'stopped_unpaid' => 0,
                        'advance' => 0,
                    ],
                    'unpaid_items' => [],
                ];
            }

            $gross = (float) $checkout->paid_price;
            $price = (float) $checkout->price;
            $discount = (float) ($checkout->discount ?? 0);
            $exclusionStatus = (string) ($checkout->exclusion_status ?: 'none');
            $enrollmentStatus = $pivotStatuses[$checkout->group_id . '|' . $checkout->student_id] ?? 'active';

            if ($exclusionStatus === 'client_excluded') {
                $recipients[$recipientKey]['case_breakdown']['client_excluded']++;
                $caseTag = 'client_excluded';
            } elseif ($exclusionStatus === 'teacher_excluded') {
                $recipients[$recipientKey]['case_breakdown']['teacher_excluded']++;
                $caseTag = 'teacher_excluded';
            } elseif ($exclusionStatus === 'both_excluded') {
                $recipients[$recipientKey]['case_breakdown']['both_excluded']++;
                $caseTag = 'both_excluded';
            } elseif ($enrollmentStatus === 'stopped') {
                if ($gross >= max(0, $price - $discount) && $gross > 0) {
                    $recipients[$recipientKey]['case_breakdown']['stopped_full']++;
                    $caseTag = 'stopped_full';
                } elseif ($gross > 0) {
                    $recipients[$recipientKey]['case_breakdown']['stopped_partial']++;
                    $caseTag = 'stopped_partial';
                } else {
                    $recipients[$recipientKey]['case_breakdown']['stopped_unpaid']++;
                    $caseTag = 'stopped_unpaid';
                }
            } elseif ((int) $checkout->month > (int) ($group->current_month ?? 0)) {
                $recipients[$recipientKey]['case_breakdown']['advance']++;
                $caseTag = 'advance';
            } elseif ($discount > 0) {
                $recipients[$recipientKey]['case_breakdown']['discounted']++;
                $caseTag = 'discounted';
            } elseif ($gross > 0 && $gross < max(0, $price - $discount)) {
                $recipients[$recipientKey]['case_breakdown']['partial']++;
                $caseTag = 'partial';
            } elseif ($gross > 0) {
                $recipients[$recipientKey]['case_breakdown']['paid_full']++;
                $caseTag = 'paid_full';
            } else {
                $caseTag = 'pending';
            }

            $isSchoolAbsorbedZero = ($exclusionStatus === 'client_excluded')
                || ($discount > 0 && $checkout->discount_bearer === 'school');

            if ($gross <= 0 && ! $isSchoolAbsorbedZero) {
                continue;
            }

            $recipients[$recipientKey]['gross_collected'] += $gross;

            $cutType = $checkout->teacher_cut_type ?: ($group?->teacher_cut_type ?: 'percentage');
            if ($cutType === 'fixed') {
                if (in_array($exclusionStatus, ['teacher_excluded', 'both_excluded'], true)) {
                    continue;
                }
                $bucketKey = $recipientKey . '|group:' . $group->id . ':m:' . $checkout->month;
                if (! isset($fixedBuckets[$bucketKey])) {
                    $fixedVal = (float) ($checkout->teacher_fixed_cut ?? $group->teacher_fixed_cut ?? 0);
                    $scope = $group->teacher_fixed_scope ?: 'per_month';
                    $due = $scope === 'per_session'
                        ? round($fixedVal * max(1, Presence::query()
                            ->where('group_id', $group->id)
                            ->where('month', $checkout->month)
                            ->where('status', '!=', 'canceled')
                            ->where('type', '!=', 'free')
                            ->where(function ($q): void {
                                $q->whereNull('session_category')
                                    ->orWhereIn('session_category', ['paid', 'early_reschedule', 'recovery_teacher_absence']);
                            })
                            ->count()), 2)
                        : round($fixedVal, 2);

                    $fixedBuckets[$bucketKey] = [
                        'recipient_key' => $recipientKey,
                        'source_id' => 'group:' . $group->id . ':m:' . $checkout->month,
                        'group_name' => $group->name,
                        'month' => $checkout->month,
                        'current_month' => (int) ($group->current_month ?? 0),
                        'fixed_scope' => $scope,
                        'gross_amount' => 0.0,
                        'payout_amount' => $due,
                    ];
                }
                $fixedBuckets[$bucketKey]['gross_amount'] += $gross;
                continue;
            }

            $share = $this->computeCheckoutTeacherShare($checkout, $group, $schoolId);
            $recipients[$recipientKey]['earned_total'] += $share;

            $isPassedPeriod = (int) $checkout->month < (int) ($group->current_month ?? 0);

            if (array_key_exists($checkout->id, $settledIds)) {
                $recipients[$recipientKey]['already_paid'] += (float) $settledIds[$checkout->id];
            } elseif ($share > 0) {
                if ($isPassedPeriod) {
                    $recipients[$recipientKey]['passed_unpaid_balance'] += $share;
                } else {
                    $recipients[$recipientKey]['in_progress_balance'] += $share;
                }
                $recipients[$recipientKey]['unpaid_balance'] += $share;
                $recipients[$recipientKey]['unpaid_items'][] = [
                    'source_type' => 'checkout',
                    'source_id' => $checkout->id,
                    'recipient_key' => $recipientKey,
                    'group_name' => $group?->name,
                    'student_name' => trim(($checkout->student?->user?->firstname ?? '') . ' ' . ($checkout->student?->user?->lastname ?? '')),
                    'month' => $checkout->month,
                    'is_passed_period' => $isPassedPeriod,
                    'cut_type' => 'percentage',
                    'gross_amount' => round($gross, 2),
                    'payout_amount' => $share,
                    'case_tag' => $caseTag,
                    'discount_bearer' => $checkout->discount_bearer,
                    'discount_reason' => $checkout->discount_reason,
                    'exclusion_status' => $exclusionStatus,
                ];
            }
        }

        foreach ($fixedBuckets as $bucket) {
            $rk = $bucket['recipient_key'];
            $due = (float) $bucket['payout_amount'];
            $sourceId = $bucket['source_id'];
            $recipients[$rk]['earned_total'] += $due;

            if (array_key_exists($sourceId, $settledIds)) {
                $recipients[$rk]['already_paid'] += (float) $settledIds[$sourceId];
            } elseif ($due > 0) {
                $isPassedBucket = (int) $bucket['month'] < (int) ($bucket['current_month'] ?? 0);
                if ($isPassedBucket) {
                    $recipients[$rk]['passed_unpaid_balance'] += $due;
                } else {
                    $recipients[$rk]['in_progress_balance'] += $due;
                }
                $recipients[$rk]['unpaid_balance'] += $due;
                $recipients[$rk]['unpaid_items'][] = [
                    'source_type' => 'checkout',
                    'source_id' => $sourceId,
                    'recipient_key' => $rk,
                    'group_name' => $bucket['group_name'],
                    'student_name' => ucfirst(str_replace('_', ' ', $bucket['fixed_scope'])),
                    'month' => $bucket['month'],
                    'is_passed_period' => $isPassedBucket,
                    'cut_type' => 'fixed',
                    'gross_amount' => round($bucket['gross_amount'], 2),
                    'payout_amount' => $due,
                ];
            }
        }

        return array_values(array_map(function (array $row): array {
            $row['earned_total'] = round($row['earned_total'], 2);
            $row['already_paid'] = round($row['already_paid'], 2);
            $row['unpaid_balance'] = round($row['unpaid_balance'], 2);
            $row['passed_unpaid_balance'] = round($row['passed_unpaid_balance'], 2);
            $row['in_progress_balance'] = round($row['in_progress_balance'], 2);
            $row['gross_collected'] = round($row['gross_collected'], 2);
            return $row;
        }, $recipients));
    }

    public function previewDawaratTeachers(string $schoolId, ?string $dawaratId = null, ?string $teacherId = null): array
    {
        $dawarats = Group::withoutGlobalScope('tenant')
            ->with(['teacher.user', 'sessions.sessionTeachers.teacher.user'])
            ->where('school_id', $schoolId)
            ->where('type', 'dawarat')
            ->when($dawaratId, fn ($q) => $q->whereKey($dawaratId))
            ->get();

        $settledMap = PayoutItem::query()
            ->where('school_id', $schoolId)
            ->where('source_type', 'dawarat_session_teacher')
            ->get()
            ->mapWithKeys(fn (PayoutItem $item) => [$item->source_id . '|' . $item->recipient_key => (float) $item->payout_amount])
            ->all();

        $recipients = [];

        foreach ($dawarats as $dawarat) {
            $paidRevenue = (float) Ticket::withoutGlobalScope('tenant')
                ->where('dawarat_id', $dawarat->id)
                ->where('status', 'paid')
                ->sum('price');

            $sessions = $dawarat->sessions;
            $sessionCount = max(1, $sessions->count());
            $sessionRevShare = $paidRevenue / $sessionCount;

            $hasExplicitSessionTeachers = $sessions->contains(fn ($s) => $s->sessionTeachers->isNotEmpty());

            if ($hasExplicitSessionTeachers) {
                foreach ($sessions as $session) {
                    foreach ($session->sessionTeachers as $st) {
                        if ($teacherId && $st->teacher_id !== $teacherId) {
                            continue;
                        }
                        $tUser = $st->teacher?->user;
                        $recipientKey = 'teacher:' . $st->teacher_id;
                        if (! isset($recipients[$recipientKey])) {
                            $recipients[$recipientKey] = [
                                'recipient_key' => $recipientKey,
                                'recipient_type' => 'teacher',
                                'recipient_teacher_id' => $st->teacher_id,
                                'recipient_name' => trim(($tUser?->firstname ?? '') . ' ' . ($tUser?->lastname ?? '')) ?: 'Teacher',
                                'department_id' => $dawarat->department_id,
                                'earned_total' => 0.0,
                                'already_paid' => 0.0,
                                'unpaid_balance' => 0.0,
                                'gross_collected' => 0.0,
                                'unpaid_items' => [],
                            ];
                        }

                        $due = $st->cut_type === 'fixed'
                            ? round((float) $st->cut_value, 2)
                            : round($sessionRevShare * ((float) $st->cut_value) / 100, 2);

                        $sourceId = $st->id;
                        $mapKey = $sourceId . '|' . $recipientKey;
                        $recipients[$recipientKey]['gross_collected'] += round($sessionRevShare, 2);
                        $recipients[$recipientKey]['earned_total'] += $due;

                        if (array_key_exists($mapKey, $settledMap)) {
                            $recipients[$recipientKey]['already_paid'] += $settledMap[$mapKey];
                        } elseif ($due > 0) {
                            $recipients[$recipientKey]['unpaid_balance'] += $due;
                            $recipients[$recipientKey]['unpaid_items'][] = [
                                'source_type' => 'dawarat_session_teacher',
                                'source_id' => $sourceId,
                                'recipient_key' => $recipientKey,
                                'dawarat_name' => $dawarat->name,
                                'session_starts_at' => (string) $session->starts_at,
                                'cut_type' => $st->cut_type,
                                'gross_amount' => round($sessionRevShare, 2),
                                'payout_amount' => $due,
                            ];
                        }
                    }
                }
            } elseif ($dawarat->teacher && (! $teacherId || $dawarat->teacher_id === $teacherId)) {
                $t = $dawarat->teacher;
                $recipientKey = 'teacher:' . $t->id;
                if (! isset($recipients[$recipientKey])) {
                    $recipients[$recipientKey] = [
                        'recipient_key' => $recipientKey,
                        'recipient_type' => 'teacher',
                        'recipient_teacher_id' => $t->id,
                        'recipient_name' => trim(($t->user?->firstname ?? '') . ' ' . ($t->user?->lastname ?? '')) ?: 'Teacher',
                        'department_id' => $dawarat->department_id,
                        'earned_total' => 0.0,
                        'already_paid' => 0.0,
                        'unpaid_balance' => 0.0,
                        'gross_collected' => 0.0,
                        'unpaid_items' => [],
                    ];
                }
                $due = ($dawarat->teacher_cut_type ?? 'percentage') === 'fixed'
                    ? round((float) ($dawarat->teacher_fixed_cut ?? 0), 2)
                    : round($paidRevenue * ((float) ($dawarat->percentage ?? 0)) / 100, 2);

                $sourceId = 'dawarat:' . $dawarat->id;
                $mapKey = $sourceId . '|' . $recipientKey;
                $recipients[$recipientKey]['gross_collected'] += round($paidRevenue, 2);
                $recipients[$recipientKey]['earned_total'] += $due;

                if (array_key_exists($mapKey, $settledMap)) {
                    $recipients[$recipientKey]['already_paid'] += $settledMap[$mapKey];
                } elseif ($due > 0) {
                    $recipients[$recipientKey]['unpaid_balance'] += $due;
                    $recipients[$recipientKey]['unpaid_items'][] = [
                        'source_type' => 'dawarat_session_teacher',
                        'source_id' => $sourceId,
                        'recipient_key' => $recipientKey,
                        'dawarat_name' => $dawarat->name,
                        'cut_type' => $dawarat->teacher_cut_type ?? 'percentage',
                        'gross_amount' => round($paidRevenue, 2),
                        'payout_amount' => $due,
                    ];
                }
            }
        }

        return array_values(array_map(function (array $row): array {
            $row['earned_total'] = round($row['earned_total'], 2);
            $row['already_paid'] = round($row['already_paid'], 2);
            $row['unpaid_balance'] = round($row['unpaid_balance'], 2);
            $row['gross_collected'] = round($row['gross_collected'], 2);
            return $row;
        }, $recipients));
    }

    public function previewLibraryAuthors(string $schoolId, ?string $recipientKeyFilter = null): array
    {
        $paidOrders = Order::withoutGlobalScope('tenant')
            ->with(['products.authorTeacher.user'])
            ->where('school_id', $schoolId)
            ->whereIn('status', ['paid', 'completed'])
            ->orderBy('created_at', 'desc')
            ->get();

        $settledMap = PayoutItem::query()
            ->where('school_id', $schoolId)
            ->where('source_type', 'order_product')
            ->get()
            ->mapWithKeys(fn (PayoutItem $item) => [$item->source_id . '|' . $item->recipient_key => (float) $item->payout_amount])
            ->all();

        $recipients = [];

        foreach ($paidOrders as $order) {
            foreach ($order->products as $product) {
                $ownership = $product->ownership_type ?: 'school';
                if ($ownership === 'school') {
                    continue;
                }

                $teacher = $product->authorTeacher;
                $authorName = $ownership === 'teacher' && $teacher
                    ? trim(($teacher->user?->firstname ?? '') . ' ' . ($teacher->user?->lastname ?? ''))
                    : trim((string) ($product->author_name ?? 'Author'));
                if ($authorName === '') {
                    $authorName = 'Author';
                }

                $recipientKey = $ownership === 'teacher' && $teacher
                    ? 'teacher:' . $teacher->id
                    : 'author:' . Str::slug($authorName);

                if ($recipientKeyFilter && $recipientKey !== $recipientKeyFilter) {
                    continue;
                }

                if (! isset($recipients[$recipientKey])) {
                    $recipients[$recipientKey] = [
                        'recipient_key' => $recipientKey,
                        'recipient_type' => $ownership === 'teacher' ? 'teacher' : 'author',
                        'recipient_teacher_id' => $ownership === 'teacher' ? $teacher?->id : null,
                        'recipient_name' => $authorName,
                        'department_id' => $product->department_id,
                        'earned_total' => 0.0,
                        'already_paid' => 0.0,
                        'unpaid_balance' => 0.0,
                        'gross_collected' => 0.0,
                        'unpaid_items' => [],
                    ];
                }

                $qte = max(1, (int) ($product->pivot->qte ?? 1));
                $unitPrice = (float) ($product->pivot->price ?? $product->price ?? 0);
                $lineGross = round($unitPrice * $qte, 2);

                $storedRoyalty = (float) ($product->pivot->author_cut_amount ?? 0);
                if ($storedRoyalty > 0) {
                    $royalty = round($storedRoyalty, 2);
                } else {
                    $cutType = $product->pivot->author_cut_type ?: ($product->author_cut_type ?: 'percentage');
                    $cutVal = (float) ($product->pivot->author_cut_value ?? $product->author_cut_value ?? 0);
                    $royalty = $cutType === 'fixed'
                        ? round($cutVal * $qte, 2)
                        : round($lineGross * $cutVal / 100, 2);
                }

                $sourceId = $order->id . ':' . $product->id;
                $mapKey = $sourceId . '|' . $recipientKey;
                $recipients[$recipientKey]['gross_collected'] += $lineGross;
                $recipients[$recipientKey]['earned_total'] += $royalty;

                if (array_key_exists($mapKey, $settledMap)) {
                    $recipients[$recipientKey]['already_paid'] += $settledMap[$mapKey];
                } elseif ($royalty > 0) {
                    $recipients[$recipientKey]['unpaid_balance'] += $royalty;
                    $recipients[$recipientKey]['unpaid_items'][] = [
                        'source_type' => 'order_product',
                        'source_id' => $sourceId,
                        'recipient_key' => $recipientKey,
                        'order_id' => $order->id,
                        'product_name' => $product->name,
                        'qte' => $qte,
                        'cut_type' => $product->pivot->author_cut_type ?: ($product->author_cut_type ?: 'percentage'),
                        'gross_amount' => $lineGross,
                        'payout_amount' => $royalty,
                    ];
                }
            }
        }

        return array_values(array_map(function (array $row): array {
            $row['earned_total'] = round($row['earned_total'], 2);
            $row['already_paid'] = round($row['already_paid'], 2);
            $row['unpaid_balance'] = round($row['unpaid_balance'], 2);
            $row['gross_collected'] = round($row['gross_collected'], 2);
            return $row;
        }, $recipients));
    }

    public function previewCourseTeachers(
        string $schoolId,
        ?string $courseId = null,
        ?string $teacherId = null,
        ?string $departmentId = null
    ): array {
        $enrollments = ELearnCourseEnrollment::withoutGlobalScope('tenant')
            ->with(['course.courseTeachers.teacher.user', 'student.user', 'user'])
            ->where('school_id', $schoolId)
            ->where('status', 'active')
            ->where('paid_price', '>', 0)
            ->when($courseId, fn ($q) => $q->where('course_id', $courseId))
            ->when($departmentId, function ($q) use ($departmentId): void {
                $q->whereHas('course', function ($c) use ($departmentId): void {
                    $c->where('department_id', $departmentId)->orWhereNull('department_id');
                });
            })
            ->orderByDesc('enrolled_at')
            ->get();

        $settledMap = PayoutItem::query()
            ->where('school_id', $schoolId)
            ->where('source_type', 'course_enrollment_teacher')
            ->get()
            ->mapWithKeys(fn (PayoutItem $item) => [$item->source_id . '|' . $item->recipient_key => (float) $item->payout_amount])
            ->all();

        $recipients = [];

        foreach ($enrollments as $enrollment) {
            $course = $enrollment->course;
            if (! $course) {
                continue;
            }

            $studentUser = $enrollment->student?->user ?? $enrollment->user;
            $studentName = trim(($studentUser?->firstname ?? '') . ' ' . ($studentUser?->lastname ?? ''))
                ?: ($studentUser?->email ?? 'Student');
            $gross = round((float) $enrollment->paid_price, 2);

            foreach ($course->courseTeachers as $courseTeacher) {
                if ($teacherId && $courseTeacher->teacher_id !== $teacherId) {
                    continue;
                }
                $teacher = $courseTeacher->teacher;
                if (! $teacher) {
                    continue;
                }

                $recipientKey = 'teacher:' . $teacher->id;
                $tUser = $teacher->user;
                $teacherName = trim(($tUser?->firstname ?? '') . ' ' . ($tUser?->lastname ?? '')) ?: 'Teacher';

                if (! isset($recipients[$recipientKey])) {
                    $recipients[$recipientKey] = [
                        'recipient_key' => $recipientKey,
                        'recipient_type' => 'teacher',
                        'recipient_teacher_id' => $teacher->id,
                        'recipient_name' => $teacherName,
                        'department_id' => $course->department_id,
                        'earned_total' => 0.0,
                        'already_paid' => 0.0,
                        'unpaid_balance' => 0.0,
                        'gross_collected' => 0.0,
                        'unpaid_items' => [],
                    ];
                }

                $cutType = $courseTeacher->cut_type ?: 'percentage';
                $cutVal = (float) ($courseTeacher->cut_value ?? 0);
                $share = $cutType === 'fixed'
                    ? round($cutVal, 2)
                    : round($gross * $cutVal / 100, 2);

                $sourceId = $enrollment->id . ':' . $courseTeacher->id;
                $mapKey = $sourceId . '|' . $recipientKey;

                $recipients[$recipientKey]['gross_collected'] += $gross;
                $recipients[$recipientKey]['earned_total'] += $share;

                if (array_key_exists($mapKey, $settledMap)) {
                    $recipients[$recipientKey]['already_paid'] += $settledMap[$mapKey];
                } elseif ($share > 0) {
                    $recipients[$recipientKey]['unpaid_balance'] += $share;
                    $recipients[$recipientKey]['unpaid_items'][] = [
                        'source_type' => 'course_enrollment_teacher',
                        'source_id' => $sourceId,
                        'recipient_key' => $recipientKey,
                        'course_title' => $course->title,
                        'student_name' => $studentName,
                        'cut_type' => $cutType,
                        'gross_amount' => $gross,
                        'payout_amount' => $share,
                    ];
                }
            }
        }

        return array_values(array_map(function (array $row): array {
            $row['earned_total'] = round($row['earned_total'], 2);
            $row['already_paid'] = round($row['already_paid'], 2);
            $row['unpaid_balance'] = round($row['unpaid_balance'], 2);
            $row['gross_collected'] = round($row['gross_collected'], 2);
            return $row;
        }, $recipients));
    }

    public function settle(array $payload, User $actor): Payout
    {
        $schoolId = (string) $payload['school_id'];
        $category = (string) $payload['category'];
        $items = $payload['items'] ?? [];
        $recipientKey = (string) $payload['recipient_key'];

        if (empty($items)) {
            abort(422, 'At least one unpaid payout item is required.');
        }

        return DB::transaction(function () use ($payload, $actor, $schoolId, $category, $items, $recipientKey): Payout {
            $grossSum = 0.0;
            $payoutSum = 0.0;

            foreach ($items as $item) {
                $exists = PayoutItem::query()
                    ->where('source_type', $item['source_type'])
                    ->where('source_id', $item['source_id'])
                    ->where('recipient_key', $item['recipient_key'] ?? $recipientKey)
                    ->lockForUpdate()
                    ->exists();

                if ($exists) {
                    abort(409, 'One or more selected items have already been paid out.');
                }

                $grossSum += (float) ($item['gross_amount'] ?? 0);
                $payoutSum += (float) ($item['payout_amount'] ?? 0);
            }

            if ($payoutSum <= 0) {
                abort(422, 'Payout amount must be greater than 0.');
            }

            $payout = Payout::create([
                'school_id' => $schoolId,
                'department_id' => $payload['department_id'] ?? null,
                'category' => $category,
                'recipient_type' => $payload['recipient_type'] ?? 'teacher',
                'recipient_teacher_id' => $payload['recipient_teacher_id'] ?? null,
                'recipient_name' => (string) $payload['recipient_name'],
                'period_month' => $payload['period_month'] ?? null,
                'period_year' => $payload['period_year'] ?? null,
                'gross_amount' => round($grossSum, 2),
                'payout_amount' => round($payoutSum, 2),
                'payment_method' => (string) ($payload['payment_method'] ?? 'cash'),
                'status' => 'paid',
                'reference_code' => 'PAY-' . strtoupper(Str::random(8)),
                'paid_by_user_id' => $actor->id,
                'paid_at' => Carbon::now(),
                'notes' => $payload['notes'] ?? null,
            ]);

            foreach ($items as $item) {
                PayoutItem::create([
                    'payout_id' => $payout->id,
                    'school_id' => $schoolId,
                    'source_type' => $item['source_type'],
                    'source_id' => $item['source_id'],
                    'recipient_key' => $item['recipient_key'] ?? $recipientKey,
                    'gross_amount' => round((float) ($item['gross_amount'] ?? 0), 2),
                    'payout_amount' => round((float) ($item['payout_amount'] ?? 0), 2),
                    'meta' => $item['meta'] ?? null,
                ]);
            }

            $txType = match ($category) {
                'dawarat_teacher' => 'dawarat_payout',
                'library_author' => 'author_payout',
                'elearn_course_teacher' => 'course_teacher_payout',
                default => 'teacher_payout',
            };

            $recipientUserId = null;
            if (! empty($payload['recipient_teacher_id'])) {
                $recipientUserId = Teacher::query()->whereKey($payload['recipient_teacher_id'])->value('user_id');
            }

            $this->ledger->record([
                'school_id' => $schoolId,
                'department_id' => $payload['department_id'] ?? null,
                'user_id' => $recipientUserId ?? $actor->id,
                'actor_id' => $actor->id,
                'direction' => 'out',
                'type' => $txType,
                'payment_method' => $payout->payment_method,
                'amount' => $payout->payout_amount,
                'reference_type' => 'payout',
                'reference_id' => $payout->id,
                'notes' => trim($payout->reference_code . ' — Payout to ' . $payout->recipient_name),
            ]);

            return $payout->load(['items', 'paidBy', 'department']);
        });
    }

    public function voidPayout(Payout $payout, User $actor): Payout
    {
        if ($payout->status === 'voided') {
            abort(422, 'This payout has already been voided.');
        }

        return DB::transaction(function () use ($payout, $actor): Payout {
            $payout->status = 'voided';
            $payout->save();

            // Free locked items so they can be settled cleanly if voided due to a mistake.
            PayoutItem::query()->where('payout_id', $payout->id)->delete();

            $this->ledger->record([
                'school_id' => $payout->school_id,
                'department_id' => $payout->department_id,
                'user_id' => $actor->id,
                'actor_id' => $actor->id,
                'direction' => 'in',
                'type' => 'payout_reversal',
                'payment_method' => $payout->payment_method,
                'amount' => $payout->payout_amount,
                'reference_type' => 'payout',
                'reference_id' => $payout->id,
                'notes' => 'Voided payout ' . $payout->reference_code,
            ]);

            return $payout->fresh(['items', 'paidBy', 'department']);
        });
    }
}
