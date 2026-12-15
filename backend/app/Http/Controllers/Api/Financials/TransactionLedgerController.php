<?php

namespace App\Http\Controllers\Api\Financials;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Models\School;
use App\Models\Transaction;
use App\Models\User;
use App\Services\TenantContext;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TransactionLedgerController extends Controller
{
    use ValidatesSorting;

    public function index(Request $request)
    {
        $authUser = $this->authorizeLedgerAccess($request);

        $validated = $request->validate([
            'scope' => ['nullable', 'string', 'in:school,global'],
            'direction' => ['nullable', 'string', 'in:in,out'],
            'type' => ['nullable', 'string', 'max:40'],
            'payment_method' => ['nullable', 'string', 'max:30'],
            'department_id' => ['nullable', 'string', 'max:64'],
            'school_id' => ['nullable', 'string', 'max:64'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date'],
            'search' => ['nullable', 'string', 'max:255'],
            'perPage' => ['nullable', 'integer', 'min:1', 'max:100'],
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
        ]);

        $baseQuery = $this->buildFilteredQuery($request, $authUser, $validated);

        $summaryRow = (clone $baseQuery)->selectRaw(
            "COUNT(*) as count, "
            . "COALESCE(SUM(CASE WHEN direction = 'out' THEN 0 ELSE CASE WHEN amount < 0 THEN 0 ELSE amount END END), 0) as total_in, "
            . "COALESCE(SUM(CASE WHEN direction = 'out' THEN ABS(amount) ELSE CASE WHEN amount < 0 THEN ABS(amount) ELSE 0 END END), 0) as total_out"
        )->first();

        $totalIn = round((float) ($summaryRow->total_in ?? 0), 2);
        $totalOut = round((float) ($summaryRow->total_out ?? 0), 2);

        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['occurred_at', 'created_at', 'amount', 'direction', 'type', 'payment_method'],
            'occurred_at',
            'desc'
        );

        $perPage = (int) ($validated['perPage'] ?? 20);
        $paginated = (clone $baseQuery)
            ->with(['user:id,firstname,lastname,email,role', 'actor:id,firstname,lastname,email,role', 'department:id,name,type', 'school:id,name,slug'])
            ->orderByRaw("COALESCE(occurred_at, created_at) " . ($sortBy === 'occurred_at' ? $sortDirection : 'desc'))
            ->when($sortBy !== 'occurred_at', fn (Builder $q) => $q->orderBy($sortBy, $sortDirection))
            ->orderBy('created_at', 'desc')
            ->paginate($perPage);

        return response()->json(array_merge($paginated->toArray(), [
            'summary' => [
                'total_in' => $totalIn,
                'total_out' => $totalOut,
                'net_balance' => round($totalIn - $totalOut, 2),
                'count' => (int) ($summaryRow->count ?? 0),
            ],
        ]), 200);
    }

    public function exportCsv(Request $request)
    {
        $authUser = $this->authorizeLedgerAccess($request);

        $validated = $request->validate([
            'scope' => ['nullable', 'string', 'in:school,global'],
            'direction' => ['nullable', 'string', 'in:in,out'],
            'type' => ['nullable', 'string', 'max:40'],
            'payment_method' => ['nullable', 'string', 'max:30'],
            'department_id' => ['nullable', 'string', 'max:64'],
            'school_id' => ['nullable', 'string', 'max:64'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date'],
            'search' => ['nullable', 'string', 'max:255'],
        ]);

        $rows = $this->buildFilteredQuery($request, $authUser, $validated)
            ->with(['user:id,firstname,lastname,email', 'actor:id,firstname,lastname,email', 'department:id,name', 'school:id,name'])
            ->orderByRaw('COALESCE(occurred_at, created_at) DESC')
            ->orderBy('created_at', 'desc')
            ->get();

        $filename = 'transactions-ledger-' . Carbon::now()->format('Y-m-d') . '.csv';

        return response()->streamDownload(function () use ($rows): void {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, [
                'Date',
                'Direction',
                'Type',
                'Amount',
                'Payment Method',
                'User',
                'Actor',
                'Department',
                'School',
                'Reference',
                'Notes',
            ]);

            foreach ($rows as $tx) {
                $date = Carbon::parse($tx->occurred_at ?? $tx->created_at)->format('Y-m-d H:i:s');
                $direction = ($tx->direction ?? 'in') === 'out' || (float) $tx->amount < 0 ? 'out' : 'in';
                $userName = trim(($tx->user?->firstname ?? '') . ' ' . ($tx->user?->lastname ?? '')) ?: ($tx->user?->email ?? '');
                $actorName = trim(($tx->actor?->firstname ?? '') . ' ' . ($tx->actor?->lastname ?? '')) ?: ($tx->actor?->email ?? '');
                $reference = $tx->reference_type
                    ? trim($tx->reference_type . ($tx->reference_id ? ' #' . $tx->reference_id : ''))
                    : '';

                fputcsv($out, [
                    $date,
                    $direction,
                    $tx->type ?? 'general',
                    number_format(abs((float) $tx->amount), 2, '.', ''),
                    $tx->payment_method ?? 'cash',
                    $userName,
                    $actorName,
                    $tx->department?->name ?? '',
                    $tx->school?->name ?? '',
                    $reference,
                    $tx->notes ?? '',
                ]);
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    protected function buildFilteredQuery(Request $request, User $authUser, array $validated): Builder
    {
        $tenantSchoolId = app(TenantContext::class)->schoolId();
        $isGlobalScope = $authUser->role === 'admin' && ($validated['scope'] ?? 'school') === 'global';

        $schoolId = null;
        if (! $isGlobalScope) {
            $schoolId = ($authUser->role === 'admin' && ! empty($validated['school_id']))
                ? $validated['school_id']
                : ($tenantSchoolId ?: $authUser->school_id);
        }

        $query = Transaction::query()
            ->when($schoolId, fn (Builder $q) => $q->where('school_id', $schoolId));

        if (! empty($validated['direction'])) {
            $dir = $validated['direction'];
            if ($dir === 'out') {
                $query->where(function (Builder $q): void {
                    $q->where('direction', 'out')->orWhere('amount', '<', 0);
                });
            } else {
                $query->where('direction', 'in')->where('amount', '>=', 0);
            }
        }

        if (! empty($validated['type']) && $validated['type'] !== 'all') {
            $query->where('type', $validated['type']);
        }

        if (! empty($validated['payment_method']) && $validated['payment_method'] !== 'all') {
            $query->where('payment_method', $validated['payment_method']);
        }

        if (! empty($validated['department_id']) && $validated['department_id'] !== 'all') {
            $query->where('department_id', $validated['department_id']);
        }

        if (! empty($validated['date_from'])) {
            $from = Carbon::parse($validated['date_from'])->startOfDay();
            $query->whereRaw('COALESCE(occurred_at, created_at) >= ?', [$from->toDateTimeString()]);
        }

        if (! empty($validated['date_to'])) {
            $to = Carbon::parse($validated['date_to'])->endOfDay();
            $query->whereRaw('COALESCE(occurred_at, created_at) <= ?', [$to->toDateTimeString()]);
        }

        $search = trim((string) ($validated['search'] ?? ''));
        if ($search !== '') {
            $like = '%' . strtolower($search) . '%';
            $query->where(function (Builder $q) use ($like): void {
                $q->whereRaw('LOWER(COALESCE(notes, "")) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(type, "")) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(payment_method, "")) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(reference_id, "")) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(reference_type, "")) LIKE ?', [$like])
                    ->orWhereHas('user', function (Builder $u) use ($like): void {
                        $u->whereRaw('LOWER(COALESCE(firstname, "")) LIKE ?', [$like])
                            ->orWhereRaw('LOWER(COALESCE(lastname, "")) LIKE ?', [$like])
                            ->orWhereRaw('LOWER(COALESCE(email, "")) LIKE ?', [$like]);
                    })
                    ->orWhereHas('actor', function (Builder $a) use ($like): void {
                        $a->whereRaw('LOWER(COALESCE(firstname, "")) LIKE ?', [$like])
                            ->orWhereRaw('LOWER(COALESCE(lastname, "")) LIKE ?', [$like])
                            ->orWhereRaw('LOWER(COALESCE(email, "")) LIKE ?', [$like]);
                    })
                    ->orWhereHas('department', fn (Builder $d) => $d->whereRaw('LOWER(COALESCE(name, "")) LIKE ?', [$like]))
                    ->orWhereHas('school', fn (Builder $s) => $s->whereRaw('LOWER(COALESCE(name, "")) LIKE ?', [$like]));
            });
        }

        return $query;
    }

    protected function authorizeLedgerAccess(Request $request): User
    {
        $user = auth('api')->user() ?? $request->user();
        if (! $user instanceof User) {
            abort(401, 'Unauthorized');
        }

        if ($user->role === 'admin') {
            return $user;
        }

        $schoolId = app(TenantContext::class)->schoolId() ?: $user->school_id;

        if ($schoolId) {
            if (School::query()->whereKey($schoolId)->where('owner_id', $user->id)->exists()) {
                return $user;
            }

            $isSchoolAdmin = DB::table('school_user')
                ->where('school_id', $schoolId)
                ->where('user_id', $user->id)
                ->whereIn('role', ['owner', 'admin'])
                ->exists();
            if ($isSchoolAdmin) {
                return $user;
            }
        }

        if ($user->role === 'employee') {
            $hasPerm = $user->permissions()
                ->when($schoolId, function ($q) use ($schoolId): void {
                    $q->where(function ($sub) use ($schoolId): void {
                        $sub->where('school_id', $schoolId)->orWhereNull('school_id');
                    });
                })
                ->whereIn('name', ['financials', 'statistics'])
                ->exists();

            if ($hasPerm) {
                return $user;
            }
        }

        abort(403, 'You are not authorized to access the transactions ledger.');
    }
}
