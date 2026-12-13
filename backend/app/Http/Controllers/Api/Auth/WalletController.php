<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\WalletAddRequest;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class WalletController extends Controller
{
    public function add(WalletAddRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($request, $validated) {
            $userId = $request->user()?->id ?? ($request->user['id'] ?? null);
            $user = User::findOrFail($userId);

            $wallet = $user->wallet()->firstOrCreate([], ['balance' => 0]);
            $wallet->balance += $validated['amount'];
            $wallet->save();

            $user->transactions()->create([
                'amount' => $validated['amount'],
            ]);

            return response()->json([
                'wallet' => $wallet,
                'message' => 'Wallet updated successfully',
            ], 200);
        });
    }

    public function show($id)
    {
        $user = User::findOrFail($id);

        return response()->json($user->wallet, 200);
    }

    public function transactions(Request $request, $id = null)
    {
        if ($id) {
            $user = User::findOrFail($id);
        } else {
            $userId = $request->user()?->id ?? ($request->user['id'] ?? null);
            $user = User::findOrFail($userId);
        }

        $period = $request->input('period');
        $grouping = $request->input('grouping');

        $query = $user->transactions();

        if ($period === 'day') {
            $query->whereDate('created_at', Carbon::today());
        } elseif ($period === 'week') {
            $query->whereBetween('created_at', [Carbon::now()->startOfWeek(), Carbon::now()->endOfWeek()]);
        } elseif ($period === 'month') {
            $query->whereYear('created_at', Carbon::now()->year)
                ->whereMonth('created_at', Carbon::now()->month);
        }

        if ($grouping === '1h') {
            $query->selectRaw('DATE_FORMAT(created_at, "%Y-%m-%d %H:00:00") as date')
                ->groupBy('date');
        } elseif ($grouping === 'day') {
            $query->selectRaw('DATE(created_at) as date')
                ->groupBy('date');
        } elseif ($grouping === 'week') {
            $query->selectRaw('CONCAT(DATE_FORMAT(created_at, "%Y-%m-week:"), WEEK(created_at)) as date')
                ->groupBy('date');
        } elseif ($grouping === 'month') {
            $query->selectRaw('DATE_FORMAT(created_at, "%Y-%m") as date')
                ->groupBy('date');
        } else {
            $query->selectRaw('created_at as date')
                ->groupBy('date');
        }

        $transactions = $query->selectRaw('SUM(amount) as total')
            ->orderBy('date')
            ->get();

        return response()->json($transactions, 200);
    }
}
