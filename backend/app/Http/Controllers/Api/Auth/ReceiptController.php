<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\CreateReceiptRequest;
use App\Http\Requests\Auth\UpdateReceiptRequest;
use App\Models\Order;
use App\Models\Receipt;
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
        $receipt = Receipt::with('order.products', 'services')->findOrFail($id);

        return response()->json($receipt);
    }

    public function create(CreateReceiptRequest $request)
    {
        return $this->create_receipt($request);
    }

    public function create_receipt(CreateReceiptRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($request, $validated) {
            $receipt = Receipt::create([
                'total' => $validated['total'],
                'type' => $validated['type'] ?? 'order',
                'user_id' => $validated['user_id'] ?? null,
                'employee_id' => $validated['employee_id'] ?? ($request->user()?->id ?? ($request->user['id'] ?? null)),
            ]);

            if (!empty($validated['order_id'])) {
                $order = Order::findOrFail($validated['order_id']);
                $order->receipt()->associate($receipt);
                $order->save();
            }

            return response()->json([
                'message' => 'Receipt generated successfully',
                'receipt' => $receipt,
            ], 201);
        });
    }

    public function update(UpdateReceiptRequest $request, $id)
    {
        $validated = $request->validated();

        $receipt = Receipt::findOrFail($id);
        $receipt->update([
            'total' => $validated['total'],
            'type' => $validated['type'],
            'user_id' => $validated['user_id'] ?? $validated['id'] ?? $receipt->user_id,
        ]);

        return response()->json($receipt);
    }

    public function delete($id)
    {
        $receipt = Receipt::findOrFail($id);
        $receipt->delete();

        return response()->json(null, 204);
    }
}
