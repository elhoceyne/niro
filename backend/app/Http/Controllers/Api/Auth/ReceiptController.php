<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Receipt;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReceiptController extends Controller
{
    public function index()
    {
        $receipts = Receipt::all();

        return response()->json($receipts);
    }

    public function show($id)
    {
        $receipt = Receipt::with('order.products','services')->findOrFail($id);
        return response()->json($receipt);
    }
    public function create_receipt(Request $request)
    {

        return DB::transaction(function () use ($request) {
            $order = Order::findOrFail($request->order_id);
            $receipt = new Receipt([
                'total' => $request->total,
                'date' => now(),
            ]);

            $receipt->order()->associate($order);

            $receipt->save();

            return response()->json(['message' => 'Receipt generated successfully'], 201);
        });
    }
    public function update(Request $request, $id)
    {
        $request->validate([
            'total' => 'required|numeric',
            'type' => 'required|string',
            'id' => 'required|exists:users,id',
        ]);

        $receipt = Receipt::findOrFail($id);
        $receipt->update($request->all());

        return response()->json($receipt);
    }

    public function delete($id)
    {
        $receipt = Receipt::findOrFail($id);
        $receipt->delete();

        return response()->json(null, 204);
    }
}
