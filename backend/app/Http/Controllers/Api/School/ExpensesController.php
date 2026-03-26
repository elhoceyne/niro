<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Controller;
use App\Models\Expense;
use App\Models\Notification;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class ExpensesController extends Controller
{

    public function index(Request $request)
    {
        $request->validate([
            'sortBy' => 'nullable|string',
            'sortDirection' => 'nullable|in:asc,desc',
            'search' => 'nullable|string',
        ]);
        $sortBy = $request->query('sortBy', 'created_at');
        $sortDirection = $request->query('sortDirection', 'desc');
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
        $expense = Expense::with(['user'])->findOrFail($id);
        return response()->json($expense, 200);
    }

    public function create(Request $request)
    {
        $request->validate([
            'total' => 'required|numeric',
            'type' => 'required|string',
            'date' => 'required|date',
            'description' => 'required|string',
        ]);

        return DB::transaction(function () use ($request) {
            $expense = Expense::create([
                'total' => $request->total,
                'type' => $request->type,
                'date' => $request->date,
                'description' => $request->description,

            ]);
            $user = User::findOrFail($request->user["id"]);
            $user->expenses()->save($expense);

            $admin = User::where("role", "admin")->first();

            $amount =  -$request->total;
            $$user = $admin;
            $user->wallet->balance += $amount;
            $user->wallet->save();

            $user->transactions()->save(new Transaction([
                "amount" => $amount,
            ]));


            return response()->json($expense, 201);
        });
    }

    public function delete($id)
    {
        $expense = Expense::findOrFail($id);

        if ($expense) {
            $expense->delete();
            return response()->json(null, 204);
        } else {
            return response()->json(['message' => 'Expense not found'], 404);
        }
    }

    public function update(Request $request, $id)
    {
        $expense = Expense::findOrFail($id);
        $request->validate([
            'total' => 'required|numeric',
            'type' => 'required|string',
            'date' => 'required|date',
            'description' => 'required|string',
        ]);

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
}
