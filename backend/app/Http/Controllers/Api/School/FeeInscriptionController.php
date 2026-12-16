<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\Financials\PayFeeRequest;
use App\Http\Requests\Financials\StoreFeeRequest;
use App\Http\Requests\Financials\UpdateFeeRequest;
use App\Models\FeeInscription;
use App\Models\Receipt;
use App\Models\Student;
use App\Models\Transaction;
use App\Models\User;
use App\Services\TenantContext;
use App\Services\TransactionLedgerService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FeeInscriptionController extends Controller
{
    use ValidatesSorting;

    public function __construct(
        protected TransactionLedgerService $ledger
    ) {
    }

    public function index(Request $request)
    {
        $request->validate([
            'sortBy' => 'nullable|string',
            'sortDirection' => 'nullable|string',
            'search' => 'nullable|string',
            'group_id' => 'nullable|string',
            'student_id' => 'nullable|string',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
            'type' => 'nullable|string',
        ]);
        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['id', 'total', 'date', 'pay_date', 'paid', 'created_at', 'updated_at'],
            'created_at',
            'desc'
        );
        $search = trim((string) $request->query('search', ''));
        $groupId = trim((string) $request->query('group_id', ''));
        $studentId = trim((string) $request->query('student_id', ''));
        $startDate = $request->query('start_date');
        $endDate = $request->query('end_date');
        $type = $request->query('type');

        $feeInscriptionsQuery = FeeInscription::query()
            ->when($studentId !== '', fn ($query) => $query->where('student_id', $studentId))
            ->when($groupId !== '', function ($query) use ($groupId) {
                $query->whereHas('student.groups', function ($groupQuery) use ($groupId) {
                    $groupQuery->where('groups.id', $groupId);
                });
            })
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($subQuery) use ($search) {
                    $subQuery->where('total', 'like', "%$search%")
                        ->orWhere('date', 'like', "%$search%")
                        ->orWhereHas('student.user', function ($userQuery) use ($search) {
                            $userQuery->where('firstname', 'like', "%$search%")
                                ->orWhere('lastname', 'like', "%$search%")
                                ->orWhere('email', 'like', "%$search%");
                        });
                });
            });

        if ($startDate && $endDate) {
            $from = Carbon::parse($startDate)->startOfDay()->toDateTimeString();
            $to = Carbon::parse($endDate)->endOfDay()->toDateTimeString();
            $feeInscriptionsQuery->whereRaw('COALESCE(date, created_at) BETWEEN ? AND ?', [$from, $to]);
        } elseif ($startDate) {
            $from = Carbon::parse($startDate)->startOfDay()->toDateTimeString();
            $feeInscriptionsQuery->whereRaw('COALESCE(date, created_at) >= ?', [$from]);
        } elseif ($endDate) {
            $to = Carbon::parse($endDate)->endOfDay()->toDateTimeString();
            $feeInscriptionsQuery->whereRaw('COALESCE(date, created_at) <= ?', [$to]);
        }

        $now = Carbon::now();
        if ($type === 'day') {
            $feeInscriptionsQuery->whereRaw('COALESCE(date, created_at) BETWEEN ? AND ?', [
                $now->copy()->startOfDay()->toDateTimeString(),
                $now->copy()->endOfDay()->toDateTimeString(),
            ]);
        } elseif ($type === 'month') {
            $feeInscriptionsQuery->whereRaw('COALESCE(date, created_at) BETWEEN ? AND ?', [
                $now->copy()->startOfMonth()->toDateTimeString(),
                $now->copy()->endOfMonth()->toDateTimeString(),
            ]);
        } elseif ($type === 'year') {
            $feeInscriptionsQuery->whereRaw('COALESCE(date, created_at) BETWEEN ? AND ?', [
                $now->copy()->startOfYear()->toDateTimeString(),
                $now->copy()->endOfYear()->toDateTimeString(),
            ]);
        }

        $feeInscriptions = $feeInscriptionsQuery->orderBy($sortBy, $sortDirection)->with(['student.user'])
            ->get();

        return $feeInscriptions;
    }

    public function show($id)
    {
        $feeInscription = FeeInscription::with(['student.user'])->findOrFail($id);

        return response()->json($feeInscription, 200);
    }

    public function create(StoreFeeRequest $request)
    {
        return DB::transaction(function () use ($request) {
            $actor = auth('api')->user() ?? $request->user();
            $student = Student::with('user')->findOrFail($request->student_id);
            $user = $student->user;
            $schoolId = app(TenantContext::class)->schoolId() ?: $user?->school_id ?: $actor?->school_id;
            $wallet = $this->ledger->schoolWalletForUser($user, $schoolId);

            if ($student->fee_inscription) {
                $feeInscription = $student->fee_inscription;

                $amount = $student->fee_inscription->total - $request->total;
                $wallet->balance = (int) $wallet->balance + (int) round($amount);
                $wallet->save();

                $student->fee_inscription()->update([
                    'total' => $request->total,
                    'date' => $request->date,
                    'school_id' => $feeInscription->school_id ?? $schoolId,
                ]);
                $feeInscription->refresh();
            } else {
                $feeInscription = FeeInscription::create([
                    'total' => $request->total,
                    'date' => $request->date,
                    'school_id' => $schoolId,
                ]);
                $student->fee_inscription()->save($feeInscription);

                $amount = -$request->total;
                $wallet->balance = (int) $wallet->balance + (int) round($amount);
                $wallet->save();
            }

            if ($actor) {
                $actor->inscription_fees()->save($feeInscription);
            }

            if ($request->boolean('paid')) {
                $paymentMethod = $this->resolvePaymentMethod($request);
                $feeInscription->update([
                    'paid' => true,
                    'pay_date' => Carbon::now(),
                ]);

                $wallet->balance = (int) $wallet->balance + (int) round((float) $request->total);
                $wallet->save();

                $this->ledger->record([
                    'user_id' => $user->id,
                    'school_id' => $schoolId,
                    'department_id' => app(TenantContext::class)->departmentId() ?: $user->department_id,
                    'actor_id' => $actor?->id ?? $user->id,
                    'direction' => 'in',
                    'type' => 'inscription_fee',
                    'payment_method' => $paymentMethod,
                    'amount' => (float) $request->total,
                    'reference_type' => 'fee_inscription',
                    'reference_id' => $feeInscription->id,
                    'notes' => $request->input('notes', 'Inscription fee payment'),
                ]);
            }

            return response()->json($feeInscription, 201);
        });
    }

    public function pay(PayFeeRequest $request)
    {
        return DB::transaction(function () use ($request) {
            $employee = auth('api')->user() ?? $request->user();
            $student = Student::with('user')->findOrFail($request->student_id);
            $studentUser = $student->user;
            $schoolId = app(TenantContext::class)->schoolId() ?: $studentUser?->school_id ?: $employee?->school_id;
            $studentWallet = $this->ledger->schoolWalletForUser($studentUser, $schoolId);

            if ($student->fee_inscription && ! $student->fee_inscription->paid) {
                $feeInscription = $student->fee_inscription;

                $amount = $student->fee_inscription->total - $request->total;
                $studentWallet->balance = (int) $studentWallet->balance + (int) round($amount);
                $studentWallet->save();

                $student->fee_inscription->update([
                    'total' => $request->total,
                    'date' => $request->date,
                    'school_id' => $feeInscription->school_id ?? $schoolId,
                ]);
            } elseif ($student->fee_inscription && $student->fee_inscription->paid) {
                return response()->json(['message' => 'Fee inscription already paid'], 400);
            } else {
                $feeInscription = FeeInscription::create([
                    'total' => $request->total,
                    'date' => $request->date,
                    'school_id' => $schoolId,
                ]);
                $student->fee_inscription()->save($feeInscription);

                $amount = -$request->total;
                $studentWallet->balance = (int) $studentWallet->balance + (int) round($amount);
                $studentWallet->save();
            }

            $admin = User::where('role', 'admin')->first();
            if ($admin) {
                $adminWallet = $this->ledger->schoolWalletForUser($admin, $schoolId);
                $adminWallet->balance = (int) $adminWallet->balance + (int) round((float) $request->total);
                $adminWallet->save();
            }

            $studentWallet->balance = (int) $studentWallet->balance + (int) round((float) $request->total);
            $studentWallet->save();

            $student->fee_inscription()->update([
                'paid' => true,
                'pay_date' => Carbon::now(),
            ]);

            $paymentMethod = $this->resolvePaymentMethod($request);

            $receipt = Receipt::create([
                'total' => $request->total,
                'type' => 'inscription fee',
                'user_id' => $studentUser->id,
                'employee_id' => $employee->id,
                'school_id' => $schoolId,
            ]);

            $this->ledger->record([
                'user_id' => $studentUser->id,
                'school_id' => $schoolId,
                'department_id' => app(TenantContext::class)->departmentId() ?: $studentUser->department_id,
                'actor_id' => $employee->id,
                'direction' => 'in',
                'type' => 'inscription_fee',
                'payment_method' => $paymentMethod,
                'amount' => (float) $request->total,
                'reference_type' => 'fee_inscription',
                'reference_id' => $feeInscription->id,
                'notes' => $request->input('notes', 'Inscription fee payment'),
            ]);

            return response()->json($receipt, 200);
        });
    }

    public function delete($id)
    {
        return DB::transaction(function () use ($id) {
            $feeInscription = FeeInscription::findOrFail($id);

            $student = Student::with('user')->find($feeInscription->student_id);
            if ($student && $student->user) {
                $amount = $feeInscription->total;
                $user = $student->user;
                $schoolId = $feeInscription->school_id ?? app(TenantContext::class)->schoolId() ?? $user->school_id;
                $wallet = $this->ledger->schoolWalletForUser($user, $schoolId);
                $wallet->balance = (int) $wallet->balance + (int) round((float) $amount);
                $wallet->save();

                $user->transactions()->save(new Transaction([
                    'amount' => $amount,
                    'school_id' => $schoolId,
                ]));
            }
            $feeInscription->delete();

            return response()->json(null, 204);
        });
    }

    public function update(UpdateFeeRequest $request, $id)
    {
        return DB::transaction(function () use ($request, $id) {
            $feeInscription = FeeInscription::find($id);

            if (! $feeInscription) {
                return response()->json(['message' => 'Fee inscription not found'], 404);
            }

            $student = Student::with('user')->find($feeInscription->student_id);
            if ($student && $student->user) {
                $amount = $feeInscription->total - $request->total;
                $user = $student->user;
                $schoolId = $feeInscription->school_id ?? app(TenantContext::class)->schoolId() ?? $user->school_id;
                $wallet = $this->ledger->schoolWalletForUser($user, $schoolId);
                $wallet->balance = (int) $wallet->balance + (int) round((float) $amount);
                $wallet->save();
            }

            $feeInscription->update([
                'total' => $request->total,
                'date' => $request->date,
            ]);

            return response()->json($feeInscription, 200);
        });
    }

    protected function resolvePaymentMethod(Request $request): string
    {
        $method = (string) ($request->input('payment_method') ?: $request->input('type') ?: 'cash');
        $allowed = ['cash', 'bank_transfer', 'card', 'ccp', 'baridimob', 'wallet'];

        return in_array($method, $allowed, true) ? $method : 'cash';
    }
}
