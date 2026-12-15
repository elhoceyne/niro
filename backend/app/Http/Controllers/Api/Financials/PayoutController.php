<?php

namespace App\Http\Controllers\Api\Financials;

use App\Http\Controllers\Controller;
use App\Models\Checkout;
use App\Models\Department;
use App\Models\ELearnCourseEnrollment;
use App\Models\Group;
use App\Models\Order;
use App\Models\Payout;
use App\Models\SessionTeacher;
use App\Models\Teacher;
use App\Models\User;
use App\Services\PayoutService;
use App\Services\TenantContext;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;

class PayoutController extends Controller
{
    public function __construct(
        protected PayoutService $payouts
    ) {
    }

    public function index(Request $request)
    {
        $validated = $request->validate([
            'category' => ['nullable', 'string', 'in:group_teacher,dawarat_teacher,library_author,elearn_course_teacher'],
            'month' => ['nullable', 'integer', 'between:1,12'],
            'year' => ['nullable', 'integer', 'min:2000', 'max:2100'],
            'status' => ['nullable', 'string', 'in:paid,voided'],
            'teacher_id' => ['nullable', 'string'],
            'department_id' => ['nullable', 'string'],
            'search' => ['nullable', 'string', 'max:120'],
            'perPage' => ['nullable'],
        ]);

        $this->authorizePayoutRead($request, $validated['teacher_id'] ?? null);
        $schoolId = $this->resolveSchoolId($request, allowNullableForAdmin: true);

        $query = $this->buildPayoutQuery($validated, $schoolId);
        $perPage = $validated['perPage'] ?? null;

        if (is_numeric($perPage) && (int) $perPage > 0) {
            return response()->json($query->paginate((int) $perPage), 200);
        }

        return response()->json(['data' => $query->get()], 200);
    }

    public function preview(Request $request)
    {
        $validated = $request->validate([
            'category' => ['nullable', 'string', 'in:group_teacher,dawarat_teacher,library_author,elearn_course_teacher'],
            'teacher_id' => ['nullable', 'string'],
            'dawarat_id' => ['nullable', 'string'],
            'month' => ['nullable', 'integer', 'between:1,12'],
            'department_id' => ['nullable', 'string'],
            'recipient_key' => ['nullable', 'string', 'max:120'],
            'only_passed_periods' => ['nullable', 'boolean'],
        ]);

        $this->authorizePayoutRead($request, $validated['teacher_id'] ?? null);
        $schoolId = $this->resolveSchoolId($request);
        $category = $validated['category'] ?? 'group_teacher';
        $departmentId = $validated['department_id'] ?? app(TenantContext::class)->departmentId();
        $month = isset($validated['month']) ? (int) $validated['month'] : null;

        $rows = $this->resolvePreviewRows(
            $schoolId,
            $category,
            $validated['teacher_id'] ?? null,
            $validated['dawarat_id'] ?? null,
            $month,
            $departmentId,
            $validated['recipient_key'] ?? null,
            (bool) ($validated['only_passed_periods'] ?? false)
        );

        return response()->json([
            'data' => $rows,
            'category' => $category,
        ], 200);
    }

    public function settle(Request $request)
    {
        $actor = $this->authorizePayoutWrite($request);
        $schoolId = $this->resolveSchoolId($request);

        $validated = $request->validate([
            'category' => ['required', 'string', 'in:group_teacher,dawarat_teacher,library_author,elearn_course_teacher'],
            'recipient_key' => ['required', 'string', 'max:120'],
            'recipient_type' => ['nullable', 'string', 'in:teacher,author'],
            'recipient_teacher_id' => ['nullable', 'string', 'exists:teachers,id'],
            'recipient_name' => ['required', 'string', 'max:255'],
            'department_id' => ['nullable', 'string'],
            'period_month' => ['nullable', 'integer', 'between:1,12'],
            'period_year' => ['nullable', 'integer', 'min:2000', 'max:2100'],
            'payment_method' => ['required', 'string', 'in:cash,bank_transfer,ccp,card,wallet,other'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.source_type' => ['required', 'string', 'in:checkout,dawarat_session_teacher,order_product,course_enrollment_teacher'],
            'items.*.source_id' => ['required', 'string', 'max:120'],
            'items.*.recipient_key' => ['nullable', 'string', 'max:120'],
            'items.*.gross_amount' => ['nullable', 'numeric', 'min:0'],
            'items.*.payout_amount' => ['required', 'numeric', 'gt:0'],
            'items.*.meta' => ['nullable', 'array'],
        ]);

        if (! empty($validated['recipient_teacher_id'])) {
            $teacher = Teacher::with('user')->findOrFail($validated['recipient_teacher_id']);
            if (! $teacher->user || ! $teacher->user->belongsToSchool($schoolId)) {
                abort(403, 'The selected teacher does not belong to this school.');
            }
        }

        $departmentId = $validated['department_id'] ?? app(TenantContext::class)->departmentId();
        if ($departmentId) {
            $deptExists = Department::query()
                ->where('id', $departmentId)
                ->where('school_id', $schoolId)
                ->exists();
            if (! $deptExists) {
                abort(403, 'The selected department does not belong to this school.');
            }
        }

        $this->assertItemsBelongToSchool($validated['items'], $schoolId);

        $payload = [
            ...$validated,
            'school_id' => $schoolId,
            'department_id' => $departmentId,
        ];

        try {
            $payout = $this->payouts->settle($payload, $actor);
        } catch (QueryException $e) {
            if ((string) $e->getCode() === '23000' || str_contains(strtolower($e->getMessage()), 'unique')) {
                abort(409, 'One or more selected items have already been paid out.');
            }
            throw $e;
        }

        return response()->json(['payout' => $payout], 201);
    }

    public function void(Request $request, string $id)
    {
        $actor = $this->authorizePayoutWrite($request);
        $schoolId = $this->resolveSchoolId($request, allowNullableForAdmin: true);

        $payout = Payout::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->findOrFail($id);

        if ($schoolId && $payout->school_id !== $schoolId) {
            abort(403, 'You do not have access to this payout.');
        }

        $voided = $this->payouts->voidPayout($payout, $actor);

        return response()->json(['payout' => $voided], 200);
    }

    public function exportCsv(Request $request)
    {
        $validated = $request->validate([
            'category' => ['nullable', 'string', 'in:group_teacher,dawarat_teacher,library_author,elearn_course_teacher'],
            'month' => ['nullable', 'integer', 'between:1,12'],
            'year' => ['nullable', 'integer', 'min:2000', 'max:2100'],
            'status' => ['nullable', 'string', 'in:paid,voided'],
            'teacher_id' => ['nullable', 'string'],
            'dawarat_id' => ['nullable', 'string'],
            'department_id' => ['nullable', 'string'],
            'recipient_key' => ['nullable', 'string', 'max:120'],
            'search' => ['nullable', 'string', 'max:120'],
        ]);

        $this->authorizePayoutRead($request, $validated['teacher_id'] ?? null);
        $schoolId = $this->resolveSchoolId($request, allowNullableForAdmin: true);

        $payouts = $this->buildPayoutQuery($validated, $schoolId)->get();

        $unpaidSections = [];
        if ($schoolId) {
            $categories = ! empty($validated['category'])
                ? [$validated['category']]
                : (! empty($validated['teacher_id'])
                    ? ['group_teacher', 'dawarat_teacher', 'elearn_course_teacher']
                    : ['group_teacher', 'dawarat_teacher', 'library_author', 'elearn_course_teacher']);

            $departmentId = $validated['department_id'] ?? app(TenantContext::class)->departmentId();
            $month = isset($validated['month']) ? (int) $validated['month'] : null;
            $search = strtolower(trim((string) ($validated['search'] ?? '')));

            foreach ($categories as $cat) {
                $rows = $this->resolvePreviewRows(
                    $schoolId,
                    $cat,
                    $validated['teacher_id'] ?? null,
                    $validated['dawarat_id'] ?? null,
                    $month,
                    $departmentId,
                    $validated['recipient_key'] ?? null
                );

                foreach ($rows as $row) {
                    if ($search !== '' && ! str_contains(strtolower((string) ($row['recipient_name'] ?? '')), $search)) {
                        continue;
                    }
                    $unpaidSections[] = ['category' => $cat, 'row' => $row];
                }
            }
        }

        $filename = 'payouts-export-' . now()->format('Y-m-d') . '.csv';

        return response()->streamDownload(function () use ($payouts, $unpaidSections): void {
            $handle = fopen('php://output', 'w');
            if ($handle === false) {
                return;
            }

            // UTF-8 BOM for Excel compatibility
            fwrite($handle, "\xEF\xBB\xBF");

            fputcsv($handle, [
                'Record Type',
                'Reference Code',
                'Category',
                'Recipient',
                'Status',
                'Period Month',
                'Period Year',
                'Payment Method',
                'Gross Amount (DZD)',
                'Payout / Earned Amount (DZD)',
                'Already Paid (DZD)',
                'Unpaid Balance (DZD)',
                'Items / Details',
                'Paid At',
                'Paid By',
                'Notes',
            ]);

            foreach ($payouts as $payout) {
                $paidByName = trim(($payout->paidBy?->firstname ?? '') . ' ' . ($payout->paidBy?->lastname ?? ''));
                fputcsv($handle, [
                    $payout->status === 'voided' ? 'Voided Payout' : 'Settled Payout',
                    $payout->reference_code,
                    $payout->category,
                    $payout->recipient_name,
                    $payout->status,
                    $payout->period_month ?? '',
                    $payout->period_year ?? '',
                    $payout->payment_method,
                    number_format((float) $payout->gross_amount, 2, '.', ''),
                    number_format((float) $payout->payout_amount, 2, '.', ''),
                    $payout->status === 'paid' ? number_format((float) $payout->payout_amount, 2, '.', '') : '0.00',
                    '0.00',
                    $payout->items->count() . ' item(s)',
                    $payout->paid_at ? $payout->paid_at->toDateTimeString() : '',
                    $paidByName,
                    $payout->notes ?? '',
                ]);
            }

            foreach ($unpaidSections as $entry) {
                $cat = $entry['category'];
                $row = $entry['row'];
                if ((float) ($row['unpaid_balance'] ?? 0) <= 0) {
                    continue;
                }

                fputcsv($handle, [
                    'Unpaid Summary',
                    '',
                    $cat,
                    $row['recipient_name'] ?? '',
                    'unpaid',
                    $validated['month'] ?? '',
                    '',
                    '',
                    number_format((float) ($row['gross_collected'] ?? 0), 2, '.', ''),
                    number_format((float) ($row['earned_total'] ?? 0), 2, '.', ''),
                    number_format((float) ($row['already_paid'] ?? 0), 2, '.', ''),
                    number_format((float) ($row['unpaid_balance'] ?? 0), 2, '.', ''),
                    count($row['unpaid_items'] ?? []) . ' unpaid item(s)',
                    '',
                    '',
                    '',
                ]);

                foreach ($row['unpaid_items'] ?? [] as $item) {
                    $detailParts = array_filter([
                        $item['group_name'] ?? $item['dawarat_name'] ?? $item['course_title'] ?? $item['product_name'] ?? null,
                        $item['student_name'] ?? null,
                        isset($item['cut_type']) ? 'Cut: ' . $item['cut_type'] : null,
                    ]);
                    fputcsv($handle, [
                        'Unpaid Item',
                        $item['source_id'] ?? '',
                        $cat,
                        $row['recipient_name'] ?? '',
                        'unpaid',
                        $item['month'] ?? '',
                        '',
                        '',
                        number_format((float) ($item['gross_amount'] ?? 0), 2, '.', ''),
                        number_format((float) ($item['payout_amount'] ?? 0), 2, '.', ''),
                        '0.00',
                        number_format((float) ($item['payout_amount'] ?? 0), 2, '.', ''),
                        implode(' | ', $detailParts),
                        '',
                        '',
                        '',
                    ]);
                }
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    private function buildPayoutQuery(array $filters, ?string $schoolId)
    {
        $search = trim((string) ($filters['search'] ?? ''));

        return Payout::query()
            ->with(['items', 'teacher.user', 'paidBy', 'department'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['category']), fn ($q) => $q->where('category', $filters['category']))
            ->when(! empty($filters['month']), fn ($q) => $q->where('period_month', (int) $filters['month']))
            ->when(! empty($filters['year']), fn ($q) => $q->where('period_year', (int) $filters['year']))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->when(! empty($filters['teacher_id']), fn ($q) => $q->where('recipient_teacher_id', $filters['teacher_id']))
            ->when(! empty($filters['department_id']), fn ($q) => $q->where('department_id', $filters['department_id']))
            ->when($search !== '', function ($q) use ($search): void {
                $q->where(function ($sub) use ($search): void {
                    $sub->where('recipient_name', 'like', "%{$search}%")
                        ->orWhere('reference_code', 'like', "%{$search}%")
                        ->orWhere('notes', 'like', "%{$search}%");
                });
            })
            ->orderByDesc('paid_at')
            ->orderByDesc('created_at');
    }

    private function resolvePreviewRows(
        string $schoolId,
        string $category,
        ?string $teacherId,
        ?string $dawaratId,
        ?int $month,
        ?string $departmentId,
        ?string $recipientKey,
        bool $onlyPassedPeriods = false
    ): array {
        $rows = match ($category) {
            'dawarat_teacher' => $this->payouts->previewDawaratTeachers($schoolId, $dawaratId, $teacherId),
            'library_author' => $this->payouts->previewLibraryAuthors($schoolId, $recipientKey),
            'elearn_course_teacher' => $this->payouts->previewCourseTeachers($schoolId, $dawaratId, $teacherId, $departmentId),
            default => $this->payouts->previewGroupTeachers($schoolId, $teacherId, $month, $departmentId, $onlyPassedPeriods),
        };

        if ($recipientKey && $category !== 'library_author') {
            $rows = array_values(array_filter(
                $rows,
                fn (array $row) => ($row['recipient_key'] ?? null) === $recipientKey
            ));
        }

        return $rows;
    }

    private function assertItemsBelongToSchool(array $items, string $schoolId): void
    {
        foreach ($items as $item) {
            $sourceType = (string) $item['source_type'];
            $sourceId = (string) $item['source_id'];

            if ($sourceType === 'checkout') {
                if (str_starts_with($sourceId, 'group:')) {
                    $parts = explode(':', $sourceId);
                    $groupId = $parts[1] ?? '';
                    $exists = $groupId !== '' && Group::withoutGlobalScope('tenant')
                        ->whereKey($groupId)
                        ->where('school_id', $schoolId)
                        ->exists();
                    if (! $exists) {
                        abort(403, 'Selected group payout item does not belong to this school.');
                    }
                    continue;
                }

                $exists = Checkout::withoutGlobalScope('tenant')
                    ->whereKey($sourceId)
                    ->where('school_id', $schoolId)
                    ->exists();
                if (! $exists) {
                    abort(403, 'Selected checkout payout item does not belong to this school.');
                }
                continue;
            }

            if ($sourceType === 'dawarat_session_teacher') {
                if (str_starts_with($sourceId, 'dawarat:')) {
                    $dawaratId = substr($sourceId, strlen('dawarat:'));
                    $exists = $dawaratId !== '' && Group::withoutGlobalScope('tenant')
                        ->whereKey($dawaratId)
                        ->where('school_id', $schoolId)
                        ->exists();
                    if (! $exists) {
                        abort(403, 'Selected dawarat payout item does not belong to this school.');
                    }
                    continue;
                }

                $exists = SessionTeacher::query()
                    ->whereKey($sourceId)
                    ->where('school_id', $schoolId)
                    ->exists();
                if (! $exists) {
                    abort(403, 'Selected session teacher item does not belong to this school.');
                }
                continue;
            }

            if ($sourceType === 'order_product') {
                $orderId = explode(':', $sourceId)[0] ?? '';
                $exists = $orderId !== '' && Order::withoutGlobalScope('tenant')
                    ->whereKey($orderId)
                    ->where('school_id', $schoolId)
                    ->exists();
                if (! $exists) {
                    abort(403, 'Selected order item does not belong to this school.');
                }
                continue;
            }

            if ($sourceType === 'course_enrollment_teacher') {
                $enrollmentId = explode(':', $sourceId)[0] ?? '';
                $exists = $enrollmentId !== '' && ELearnCourseEnrollment::withoutGlobalScope('tenant')
                    ->whereKey($enrollmentId)
                    ->where('school_id', $schoolId)
                    ->exists();
                if (! $exists) {
                    abort(403, 'Selected course enrollment item does not belong to this school.');
                }
            }
        }
    }

    private function isSchoolOwnerOrAdmin(User $user, ?string $schoolId = null): bool
    {
        if (in_array($user->role, ['admin', 'owner'], true)) {
            return true;
        }

        $targetSchoolId = $schoolId ?: app(TenantContext::class)->schoolId() ?: $user->school_id;
        if (! $targetSchoolId) {
            return false;
        }

        if (\App\Models\School::query()->whereKey($targetSchoolId)->where('owner_id', $user->id)->exists()) {
            return true;
        }

        return \Illuminate\Support\Facades\DB::table('school_user')
            ->where('school_id', $targetSchoolId)
            ->where('user_id', $user->id)
            ->whereIn('role', ['owner', 'admin'])
            ->exists();
    }

    private function authorizePayoutRead(Request $request, ?string $requestedTeacherId = null): User
    {
        $user = auth('api')->user() ?? $request->user();
        if (! $user instanceof User) {
            abort(401, 'Unauthorized');
        }

        $schoolId = app(TenantContext::class)->schoolId()
            ?: ($request->input('school_id') ?? $request->query('school_id'));

        if ($this->isSchoolOwnerOrAdmin($user, $schoolId ? (string) $schoolId : null)) {
            return $user;
        }

        if (
            $user->role === 'employee'
            && $user->permissions()->whereIn('name', ['financials', 'statistics'])->exists()
        ) {
            return $user;
        }

        if (
            $user->role === 'teacher'
            && $requestedTeacherId
            && $user->teacher
            && (string) $user->teacher->id === (string) $requestedTeacherId
        ) {
            return $user;
        }

        abort(403, 'You are not authorized to view payouts.');
    }

    private function authorizePayoutWrite(Request $request): User
    {
        $user = auth('api')->user() ?? $request->user();
        if (! $user instanceof User) {
            abort(401, 'Unauthorized');
        }

        $schoolId = app(TenantContext::class)->schoolId()
            ?: ($request->input('school_id') ?? $request->query('school_id'));

        if ($this->isSchoolOwnerOrAdmin($user, $schoolId ? (string) $schoolId : null)) {
            return $user;
        }

        if (
            $user->role === 'employee'
            && $user->permissions()->where('name', 'financials')->exists()
        ) {
            return $user;
        }

        abort(403, 'You are not authorized to manage payouts.');
    }

    private function resolveSchoolId(Request $request, bool $allowNullableForAdmin = false): ?string
    {
        $tenant = app(TenantContext::class);
        if ($tenant->hasSchool()) {
            return $tenant->schoolId();
        }

        $user = auth('api')->user() ?? $request->user();
        if ($user && $user->role !== 'admin') {
            $requestedSchoolId = $request->input('school_id') ?? $request->query('school_id');
            if ($requestedSchoolId && ! $user->belongsToSchool((string) $requestedSchoolId)) {
                abort(403, 'You do not have access to this school.');
            }
            $schoolId = $requestedSchoolId ?: $user->school_id;
            if (! $schoolId) {
                abort(422, 'A school context is required for payout operations.');
            }
            return (string) $schoolId;
        }

        $schoolId = $request->input('school_id') ?? $request->query('school_id');
        if (! $schoolId) {
            $teacherId = $request->input('teacher_id')
                ?? $request->input('recipient_teacher_id')
                ?? $request->query('teacher_id');
            if ($teacherId) {
                $schoolId = Teacher::with('user')->find($teacherId)?->user?->school_id;
            }
        }

        if (! $schoolId && ! $allowNullableForAdmin) {
            abort(422, 'A school context is required for payout operations.');
        }

        return $schoolId ? (string) $schoolId : null;
    }
}
