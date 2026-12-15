<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\Financials\StoreExpenseRequest;
use App\Http\Requests\Financials\UpdateExpenseRequest;
use App\Models\Department;
use App\Models\Expense;
use App\Models\School;
use App\Models\User;
use App\Services\TenantContext;
use App\Services\TransactionLedgerService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ExpensesController extends Controller
{
    use ValidatesSorting;

    public function __construct(
        protected TransactionLedgerService $ledger
    ) {
    }

    public function index(Request $request)
    {
        $this->authorizeExpensesAccess();
        $request->validate([
            'sortBy' => 'nullable|string',
            'sortDirection' => 'nullable|string',
            'search' => 'nullable|string',
            'department_id' => 'nullable|string',
        ]);

        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['id', 'total', 'type', 'date', 'description', 'created_at', 'updated_at'],
            'created_at',
            'desc'
        );
        $search = trim((string) $request->query('search', ''));
        $departmentFilter = trim((string) $request->query('department_id', ''));

        $expensesQuery = Expense::query()
            ->when($search !== '', function ($query) use ($search) {
                return $query->where(function ($subQuery) use ($search) {
                    $subQuery->where('total', 'like', "%$search%")
                        ->orWhere('type', 'like', "%$search%")
                        ->orWhere('date', 'like', "%$search%")
                        ->orWhere('description', 'like', "%$search%");
                });
            })
            ->when($departmentFilter === 'school_wide', function ($query) {
                $query->whereNull('department_id');
            })
            ->when(
                $departmentFilter !== '' && $departmentFilter !== 'all' && $departmentFilter !== 'school_wide',
                function ($query) use ($departmentFilter) {
                    $query->where('department_id', $departmentFilter);
                }
            );

        $expenses = $expensesQuery->orderBy($sortBy, $sortDirection)
            ->with(['user', 'department'])
            ->get();

        return $expenses;
    }

    public function show($id)
    {
        $this->authorizeExpensesAccess();
        $expense = Expense::with(['user', 'department'])->findOrFail($id);

        return response()->json($expense, 200);
    }

    public function create(StoreExpenseRequest $request)
    {
        $this->authorizeExpensesAccess();

        $extra = $request->validate([
            'department_id' => ['nullable', 'uuid'],
            'payment_method' => ['nullable', 'string', 'max:30'],
        ]);

        $actor = auth('api')->user() ?? $request->user();
        $schoolId = $this->resolveSchoolId($request, $actor);
        $hasExplicitDepartment = $request->exists('department_id');
        $departmentId = ! empty($extra['department_id']) ? (string) $extra['department_id'] : null;

        $this->validateDepartmentForSchool($departmentId, $schoolId);

        return DB::transaction(function () use ($request, $extra, $actor, $schoolId, $hasExplicitDepartment, $departmentId) {
            $requestedUserId = $request->input('user.id');
            $expenseUser = $requestedUserId
                ? User::findOrFail($requestedUserId)
                : $actor;

            $expense = Expense::create([
                'total' => $request->total,
                'type' => $request->type,
                'date' => $request->date,
                'description' => $request->description,
                'user_id' => $expenseUser->id,
                'school_id' => $schoolId,
                'department_id' => $departmentId,
            ]);

            if ($hasExplicitDepartment && $departmentId === null && $expense->department_id !== null) {
                $expense->forceFill(['department_id' => null])->save();
            }

            $resolvedSchoolId = $expense->school_id ?: $schoolId;
            $wallet = $this->ledger->schoolWalletForUser($expenseUser, $resolvedSchoolId);
            $wallet->balance = (int) $wallet->balance - (int) round((float) $expense->total);
            $wallet->save();

            $this->ledger->record([
                'user_id' => $expenseUser->id,
                'school_id' => $resolvedSchoolId,
                'department_id' => $expense->department_id,
                'actor_id' => $actor->id,
                'direction' => 'out',
                'type' => 'expense',
                'payment_method' => (string) ($extra['payment_method'] ?? 'cash'),
                'amount' => (float) $expense->total,
                'reference_type' => 'expense',
                'reference_id' => $expense->id,
                'notes' => trim(($expense->type ? $expense->type . ': ' : '') . ($expense->description ?? '')),
                'occurred_at' => $expense->date ?? now(),
            ]);

            return response()->json($expense->load(['user', 'department']), 201);
        });
    }

    public function delete($id)
    {
        $this->authorizeExpensesAccess();
        $expense = Expense::findOrFail($id);
        $actor = auth('api')->user() ?? request()->user();

        return DB::transaction(function () use ($expense, $actor) {
            $amount = (float) $expense->total;
            $expenseUser = $expense->user ?? $actor;
            $resolvedSchoolId = $expense->school_id ?: $this->resolveSchoolId(request(), $actor);

            if ($amount > 0 && $expenseUser instanceof User) {
                $wallet = $this->ledger->schoolWalletForUser($expenseUser, $resolvedSchoolId);
                $wallet->balance = (int) $wallet->balance + (int) round($amount);
                $wallet->save();

                $this->ledger->record([
                    'user_id' => $expenseUser->id,
                    'school_id' => $resolvedSchoolId,
                    'department_id' => $expense->department_id,
                    'actor_id' => $actor->id,
                    'direction' => 'in',
                    'type' => 'expense_reversal',
                    'payment_method' => 'cash',
                    'amount' => $amount,
                    'reference_type' => 'expense',
                    'reference_id' => $expense->id,
                    'notes' => trim('Reversal of deleted expense: ' . ($expense->description ?? $expense->type)),
                    'occurred_at' => now(),
                ]);
            }

            $expense->delete();

            return response()->json(null, 204);
        });
    }

    public function update(UpdateExpenseRequest $request, $id)
    {
        $this->authorizeExpensesAccess();
        $expense = Expense::findOrFail($id);

        $extra = $request->validate([
            'department_id' => ['nullable', 'uuid'],
            'payment_method' => ['nullable', 'string', 'max:30'],
        ]);

        $actor = auth('api')->user() ?? $request->user();
        $resolvedSchoolId = $expense->school_id ?: $this->resolveSchoolId($request, $actor);
        $hasExplicitDepartment = $request->exists('department_id');
        $departmentId = $hasExplicitDepartment
            ? (! empty($extra['department_id']) ? (string) $extra['department_id'] : null)
            : $expense->department_id;

        if ($hasExplicitDepartment) {
            $this->validateDepartmentForSchool($departmentId, $resolvedSchoolId);
        }

        return DB::transaction(function () use ($request, $extra, $expense, $actor, $resolvedSchoolId, $hasExplicitDepartment, $departmentId) {
            $oldTotal = (float) $expense->total;
            $newTotal = (float) $request->total;
            $delta = round($newTotal - $oldTotal, 2);

            $updates = [
                'total' => $request->total,
                'type' => $request->type,
                'date' => $request->date,
                'description' => $request->description,
            ];
            if ($hasExplicitDepartment) {
                $updates['department_id'] = $departmentId;
            }

            $expense->update($updates);

            if ($delta != 0.0) {
                $expenseUser = $expense->user ?? $actor;
                if ($expenseUser instanceof User) {
                    $wallet = $this->ledger->schoolWalletForUser($expenseUser, $resolvedSchoolId);
                    $wallet->balance = (int) $wallet->balance - (int) round($delta);
                    $wallet->save();
                }

                $this->ledger->record([
                    'user_id' => $expenseUser?->id ?? $actor->id,
                    'school_id' => $resolvedSchoolId,
                    'department_id' => $expense->department_id,
                    'actor_id' => $actor->id,
                    'direction' => $delta > 0 ? 'out' : 'in',
                    'type' => $delta > 0 ? 'expense' : 'expense_reversal',
                    'payment_method' => (string) ($extra['payment_method'] ?? 'cash'),
                    'amount' => abs($delta),
                    'reference_type' => 'expense',
                    'reference_id' => $expense->id,
                    'notes' => trim(($delta > 0 ? 'Expense adjustment (+): ' : 'Expense adjustment (-): ') . ($expense->description ?? $expense->type)),
                    'occurred_at' => now(),
                ]);
            }

            return response()->json($expense->fresh(['user', 'department']), 200);
        });
    }

    private function validateDepartmentForSchool(?string $departmentId, ?string $schoolId): void
    {
        if ($departmentId === null) {
            return;
        }

        $exists = Department::query()
            ->where('id', $departmentId)
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->exists();

        if (! $exists) {
            throw ValidationException::withMessages([
                'department_id' => ['The selected department does not belong to the active school.'],
            ]);
        }
    }

    private function resolveSchoolId(Request $request, ?User $user): ?string
    {
        return app(TenantContext::class)->schoolId()
            ?? ($user && $user->role !== 'admin' ? $user->school_id : null)
            ?? $user?->school_id;
    }

    private function authorizeExpensesAccess(): void
    {
        $user = auth('api')->user() ?? request()->user();
        if (! $user instanceof User) {
            abort(401, 'Unauthorized');
        }

        if ($user->role === 'admin') {
            return;
        }

        $schoolId = $this->resolveSchoolId(request(), $user);

        if ($schoolId) {
            $isSchoolAdminOrOwner = School::query()
                ->whereKey($schoolId)
                ->where(function ($q) use ($user) {
                    $q->where('owner_id', $user->id)
                        ->orWhereHas('members', function ($m) use ($user) {
                            $m->where('users.id', $user->id)
                                ->whereIn('school_user.role', ['owner', 'admin']);
                        });
                })
                ->exists();

            if ($isSchoolAdminOrOwner) {
                return;
            }
        }

        if (
            $user->role === 'employee'
            && $user->permissions()
                ->where('name', 'financials')
                ->when($schoolId, function ($q) use ($schoolId, $user) {
                    $q->where(function ($sub) use ($schoolId, $user) {
                        $sub->where('school_id', $schoolId);
                        if ((string) $user->school_id === (string) $schoolId) {
                            $sub->orWhereNull('school_id');
                        }
                    });
                })
                ->exists()
        ) {
            return;
        }

        abort(403, 'You are not authorized to manage expenses.');
    }
}
