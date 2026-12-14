<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\Financials\StoreExpenseRequest;
use App\Http\Requests\Financials\UpdateExpenseRequest;
use App\Models\Expense;
use App\Models\Notification;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class ExpensesController extends Controller
{
    use ValidatesSorting;

    public function index(Request $request)
    {
        $this->authorizeExpensesAccess();
        $request->validate([
            'sortBy' => 'nullable|string',
            'sortDirection' => 'nullable|string',
            'search' => 'nullable|string',
        ]);
        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['id', 'total', 'type', 'date', 'description', 'created_at', 'updated_at'],
            'created_at',
            'desc'
        );
        $search = $request->query('search', '');

        $expensesQuery = Expense::when($search, function ($query) use ($search) {
            return $query->where(function ($subQuery) use ($search) {
                $subQuery->where('total', 'like', "%$search%")
                    ->orWhere('type', 'like', "%$search%")
                    ->orWhere('date', 'like', "%$search%")
                    ->orWhere('description', 'like', "%$search%");
            });
        });

        $expenses = $expensesQuery->orderBy($sortBy, $sortDirection)
            ->with(["user"])
            ->get();

        return $expenses;
    }

    public function show($id)
    {
        $this->authorizeExpensesAccess();
        $expense = Expense::with(['user'])->findOrFail($id);
        return response()->json($expense, 200);
    }

    public function create(StoreExpenseRequest $request)
    {
        $this->authorizeExpensesAccess();

        return DB::transaction(function () use ($request) {
            $expense = Expense::create([
                'total' => $request->total,
                'type' => $request->type,
                'date' => $request->date,
                'description' => $request->description,

            ]);
            $user = User::findOrFail($request->input('user.id') ?? auth('api')->id());
            $user->expenses()->save($expense);

            $admin = User::where("role", "admin")->firstOrFail();

            $amount = -$request->total;
            $user = $admin;
            $wallet = $user->wallet()->firstOrCreate([], ['balance' => 0]);
            $wallet->balance += $amount;
            $wallet->save();

            $user->transactions()->save(new Transaction([
                "amount" => $amount,
            ]));


            return response()->json($expense, 201);
        });
    }

    public function delete($id)
    {
        $this->authorizeExpensesAccess();
        $expense = Expense::findOrFail($id);

        if ($expense) {
            $expense->delete();
            return response()->json(null, 204);
        } else {
            return response()->json(['message' => 'Expense not found'], 404);
        }
    }

    public function update(UpdateExpenseRequest $request, $id)
    {
        $this->authorizeExpensesAccess();
        $expense = Expense::findOrFail($id);

        if ($expense) {
            $expense->update([
                'total' => $request->total,
                'type' => $request->type,
                'date' => $request->date,
                'description' => $request->description,
            ]);

            return response()->json($expense, 200);
        } else {
            return response()->json(['message' => 'Expense not found'], 404);
        }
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

        if (
            $user->role === 'employee'
            && $user->permissions()->where('name', 'financials')->exists()
        ) {
            return;
        }

        abort(403, 'You are not authorized to manage expenses.');
    }
}
