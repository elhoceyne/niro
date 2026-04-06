<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Controller;
use App\Models\FeeInscription;
use App\Models\Receipt;
use App\Models\Student;
use App\Models\Transaction;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FeeInscriptionController extends Controller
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

        $feeInscriptionsQuery = FeeInscription::when($search, function ($query) use ($search) {
            return $query->where(function ($subQuery) use ($search) {
                $subQuery->where('total', 'like', "%$search%")
                    ->orWhere('date', 'like', "%$search%");
            });
        });

        $feeInscriptions = $feeInscriptionsQuery->orderBy($sortBy, $sortDirection)->with(['student.user'])
            ->get();

        return $feeInscriptions;
    }

    public function show($id)
    {
        $feeInscription = FeeInscription::with(['student.user'])->findOrFail($id);

        return response()->json($feeInscription, 200);
    }

    public function create(Request $request)
    {
        $request->validate([
            'student_id' => 'required|exists:students,id',
            'total' => 'required|numeric',
            'date' => 'required|date',
        ]);

        return DB::transaction(function () use ($request) {
            $student = Student::findOrFail($request->student_id);

            if ($student->fee_inscription) {
                $feeInscription = $student->fee_inscription;

                $amount = $student->fee_inscription->total - $request->total;
                $user = $student->user;
                $wallet = $user->wallet;
                $wallet->balance += $amount;
                $wallet->save();

                $user->transactions()->save(new Transaction(['amount' => $amount]));
                $student->fee_inscription()->update([
                    'total' => $request->total,
                    'date' => $request->date,
                ]);
            } else {
                $feeInscription = FeeInscription::create([
                    'total' => $request->total,
                    'date' => $request->date,
                ]);
                $student->fee_inscription()->save($feeInscription);

                $amount = -$request->total;
                $user = $student->user;
                $wallet = $user->wallet;
                $wallet->balance += $amount;
                $wallet->save();

                $user->transactions()->save(new Transaction(['amount' => $amount]));
            }

            auth('api')->user()->inscription_fees()->save($feeInscription);

            return response()->json($feeInscription, 201);
        });
    }

    public function pay(Request $request)
    {
        $request->validate([
            'student_id' => 'required|exists:students,id',
            'total' => 'required|numeric',
            'date' => 'required|date',
            'type' => 'required|string',
        ]);

        return DB::transaction(function () use ($request) {
            $employee = auth('api')->user();
            $student = Student::findOrFail($request->student_id);

            if ($student->fee_inscription && ! $student->fee_inscription->paid) {
                $feeInscription = $student->fee_inscription;

                $amount = $student->fee_inscription->total - $request->total;
                $user = $student->user;
                $wallet = $user->wallet;
                $wallet->balance += $amount;
                $wallet->save();

                $user->transactions()->save(new Transaction(['amount' => $amount]));
                $student->fee_inscription->update([
                    'total' => $request->total,
                    'date' => $request->date,
                ]);
            } elseif ($student->fee_inscription && $student->fee_inscription->paid) {
                return response()->json(['message' => 'Fee inscription already paid'], 400);
            } else {
                $feeInscription = FeeInscription::create([
                    'total' => $request->total,
                    'date' => $request->date,
                ]);
                $student->fee_inscription()->save($feeInscription);

                $amount = -$request->total;
                $user = $student->user;
                $wallet = $user->wallet;
                $wallet->balance += $amount;
                $wallet->save();

                $user->transactions()->save(new Transaction(['amount' => $amount]));
            }

            $admin = User::where('role', 'admin')->first();

            $adminWallet = $admin->wallet;
            $adminWallet->balance += $request->total;
            $adminWallet->save();
            $admin->transactions()->save(new Transaction(['amount' => $request->total]));

            $studentUser = $student->user;
            $studentWallet = $studentUser->wallet;
            $studentWallet->balance += $request->total;
            $studentWallet->save();
            $studentUser->transactions()->save(new Transaction(['amount' => $request->total]));

            $student->fee_inscription()->update([
                'paid' => true,
                'pay_date' => Carbon::now(),
            ]);

            $receipt = Receipt::create([
                'total' => $request->total,
                'type' => 'inscription fee',
                'user_id' => $studentUser->id,
                'employee_id' => $employee->id,
            ]);

            return response()->json($receipt, 200);
        });
    }

    public function delete($id)
    {
        return DB::transaction(function () use ($id) {
            $feeInscription = FeeInscription::findOrFail($id);

            $student = Student::find($feeInscription->student_id);
            $amount = $student->fee_inscription->total;
            $user = $student->user;
            $wallet = $user->wallet;
            $wallet->balance += $amount;
            $wallet->save();

            $user->transactions()->save(new Transaction(['amount' => $amount]));
            $feeInscription->delete();

            return response()->json(null, 204);
        });
    }

    public function update(Request $request, $id)
    {
        $request->validate([
            'total' => 'required|numeric',
            'date' => 'required|date',
        ]);

        return DB::transaction(function () use ($request, $id) {
            $feeInscription = FeeInscription::find($id);

            if (! $feeInscription) {
                return response()->json(['message' => 'Fee inscription not found'], 404);
            }

            $student = Student::find($feeInscription->student_id);
            $amount = $student->fee_inscription->total - $request->total;
            $user = $student->user;
            $wallet = $user->wallet;
            $wallet->balance += $amount;
            $wallet->save();

            $user->transactions()->save(new Transaction(['amount' => $amount]));
            $feeInscription->update([
                'total' => $request->total,
                'date' => $request->date,
            ]);

            return response()->json($feeInscription, 200);
        });
    }
}
