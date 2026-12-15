<?php

use App\Models\Client;
use App\Models\Department;
use App\Models\Order;
use App\Models\Payout;
use App\Models\PayoutItem;
use App\Models\Product;
use App\Models\School;
use App\Models\Teacher;
use App\Models\Transaction;
use App\Models\User;
use Database\Seeders\DemoDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Passport\Passport;

uses(RefreshDatabase::class);

test('library products normalize ownership & cuts across school, teacher, and external author', function () {
    $this->seed(DemoDataSeeder::class);

    $school1 = School::where('slug', 'niro-complex')->firstOrFail();
    $school1Admin = User::where('email', 'admin.niro@niro.test')->firstOrFail();
    $dept1 = $school1->departments()->orderBy('sort_order')->firstOrFail();
    $teacher = Teacher::whereHas('user', fn ($q) => $q->where('school_id', $school1->id))->firstOrFail();

    Passport::actingAs($school1Admin, [], 'api');
    $headers = [
        'X-School-Id' => $school1->id,
        'X-Department-Id' => $dept1->id,
    ];

    // 1. School-owned product
    $schoolProdRes = $this->withHeaders($headers)
        ->postJson('/api/products', [
            'name' => 'School Notebook Pack',
            'price' => 800,
            'purchase_price' => 450,
            'qte' => 50,
            'level' => 'All Levels',
            'tags' => 'stationery-school',
            'ownership_type' => 'school',
        ])
        ->assertCreated();
    $schoolProdId = $schoolProdRes->json('id');
    expect($schoolProdId)->not->toBeNull()
        ->and($schoolProdRes->json('product.ownership_type'))->toBe('school')
        ->and($schoolProdRes->json('product.author_cut_value'))->toBeNull();

    // 2. Teacher-authored percentage cut (20%)
    $teacherProdRes = $this->withHeaders($headers)
        ->postJson('/api/products', [
            'name' => 'Math Workbook Teacher Edition',
            'price' => 2000,
            'purchase_price' => 700,
            'qte' => 25,
            'ownership_type' => 'teacher',
            'author_teacher_id' => $teacher->id,
            'author_cut_type' => 'percentage',
            'author_cut_value' => 20,
        ])
        ->assertCreated();
    expect($teacherProdRes->json('product.ownership_type'))->toBe('teacher')
        ->and($teacherProdRes->json('product.author_teacher_id'))->toBe($teacher->id)
        ->and((float) $teacherProdRes->json('product.author_cut_value'))->toBe(20.0);

    // 3. External author fixed cut (300 DZD / unit), switch back to school -> clears author fields, then restore
    $extName = 'Dr. Karim Author';
    $extProdRes = $this->withHeaders($headers)
        ->postJson('/api/products', [
            'name' => 'Physics Compendium',
            'price' => 1500,
            'purchase_price' => 500,
            'qte' => 40,
            'ownership_type' => 'author',
            'author_name' => $extName,
            'author_cut_type' => 'fixed',
            'author_cut_value' => 300,
        ])
        ->assertCreated();
    $extProdId = $extProdRes->json('id');

    $this->withHeaders($headers)
        ->postJson("/api/products/{$extProdId}", [
            'name' => 'Physics Compendium',
            'price' => 1500,
            'qte' => 40,
            'ownership_type' => 'school',
        ])
        ->assertOk();

    $cleared = Product::withoutGlobalScope('tenant')->findOrFail($extProdId);
    expect($cleared->ownership_type)->toBe('school')
        ->and($cleared->author_name)->toBeNull()
        ->and($cleared->author_cut_type)->toBeNull()
        ->and($cleared->author_cut_value)->toBeNull();

    $this->withHeaders($headers)
        ->postJson("/api/products/{$extProdId}", [
            'name' => 'Physics Compendium',
            'price' => 1500,
            'qte' => 40,
            'ownership_type' => 'author',
            'author_name' => $extName,
            'author_cut_type' => 'fixed',
            'author_cut_value' => 300,
        ])
        ->assertOk();

    // 4. Delete temporary school-owned product
    $this->withHeaders($headers)
        ->deleteJson("/api/products/{$schoolProdId}")
        ->assertOk();
    expect(Product::withoutGlobalScope('tenant')->find($schoolProdId))->toBeNull();
});

test('library orders accrue royalties strictly on payment and enforce settle, 409 double-pay guard, CSV export and void reversal', function () {
    $this->seed(DemoDataSeeder::class);

    $school1 = School::where('slug', 'niro-complex')->firstOrFail();
    $school1Admin = User::where('email', 'admin.niro@niro.test')->firstOrFail();
    $dept1 = $school1->departments()->orderBy('sort_order')->firstOrFail();

    Passport::actingAs($school1Admin, [], 'api');
    $headers = [
        'X-School-Id' => $school1->id,
        'X-Department-Id' => $dept1->id,
    ];

    // Isolated teacher so seeded demo orders don't mix into counts
    $teacherEmail = 'author.teacher.' . Str::lower(Str::random(5)) . '@niro.test';
    $teacherUserRes = $this->withHeaders($headers)
        ->postJson('/api/users', [
            'role' => 'teacher',
            'firstname' => 'Leila',
            'lastname' => 'AuthorSpec',
            'email' => $teacherEmail,
            'birthdate' => '1991-06-05',
            'birthplace' => 'Algiers',
            'address' => 'Kouba',
            'gender' => 'female',
            'phone_numbers' => ['0555667788'],
            'percentage' => 50,
            'modules' => ['mathematics'],
        ])
        ->assertCreated();
    $teacher = Teacher::where('user_id', $teacherUserRes->json('id'))->firstOrFail();

    $extAuthorName = 'Prof. Merouane ' . Str::upper(Str::random(4));

    $extProductId = $this->withHeaders($headers)
        ->postJson('/api/products', [
            'name' => 'Fixed Royalty Book',
            'price' => 1500,
            'purchase_price' => 400,
            'qte' => 30,
            'ownership_type' => 'author',
            'author_name' => $extAuthorName,
            'author_cut_type' => 'fixed',
            'author_cut_value' => 300,
        ])
        ->assertCreated()
        ->json('id');

    $teacherProductId = $this->withHeaders($headers)
        ->postJson('/api/products', [
            'name' => 'Percent Royalty Guide',
            'price' => 2000,
            'purchase_price' => 600,
            'qte' => 20,
            'ownership_type' => 'teacher',
            'author_teacher_id' => $teacher->id,
            'author_cut_type' => 'percentage',
            'author_cut_value' => 25,
        ])
        ->assertCreated()
        ->json('id');

    $clientUser = User::where('school_id', $school1->id)->where('role', 'student')->firstOrFail();

    // 1. Create pending order: 2 x 1500 (fixed cut 300*2 = 600) + 1 x 2000 (25% = 500) = 5000 total
    $orderRes = $this->withHeaders($headers)
        ->postJson("/api/orders/clients/{$clientUser->id}", [
            'products' => [
                ['id' => $extProductId, 'qte' => 2, 'price' => 1500],
                ['id' => $teacherProductId, 'qte' => 1, 'price' => 2000],
            ],
        ])
        ->assertCreated();
    $orderId = $orderRes->json('id');
    expect($orderId)->not->toBeNull()
        ->and((float) $orderRes->json('order.total'))->toBe(5000.0);

    // Also create a second pending order -> cancel -> delete cleanly
    $throwawayOrderId = $this->withHeaders($headers)
        ->postJson("/api/orders/clients/{$clientUser->id}", [
            'products' => [
                ['id' => $extProductId, 'qte' => 1, 'price' => 1500],
            ],
        ])
        ->assertCreated()
        ->json('id');

    $this->withHeaders($headers)
        ->putJson("/api/orders/{$throwawayOrderId}", ['action' => 'canceled'])
        ->assertOk();
    $this->withHeaders($headers)
        ->deleteJson("/api/orders/{$throwawayOrderId}")
        ->assertOk();
    expect(Order::withoutGlobalScope('tenant')->find($throwawayOrderId))->toBeNull();

    // 2. While pending, neither our external author nor teacher accrues unpaid royalties
    $beforePay = collect($this->withHeaders($headers)
        ->getJson('/api/payouts/preview?category=library_author')
        ->assertOk()
        ->json('data'));
    expect($beforePay->firstWhere('recipient_name', $extAuthorName))->toBeNull()
        ->and($beforePay->firstWhere('recipient_teacher_id', $teacher->id))->toBeNull();

    // 3. Pay order -> status paid, snapshots author_cut_amount, writes library_order 'in' ledger tx
    $payRes = $this->withHeaders($headers)
        ->postJson("/api/orders/{$orderId}/pay", ['total' => 5000])
        ->assertOk();
    expect($payRes->json('order.status'))->toBe('paid')
        ->and($payRes->json('receipt.id'))->not->toBeNull();

    $ledgerTx = Transaction::withoutGlobalScope('tenant')
        ->where('school_id', $school1->id)
        ->where('reference_type', 'order')
        ->where('reference_id', $orderId)
        ->where('type', 'library_order')
        ->firstOrFail();
    expect($ledgerTx->direction)->toBe('in')
        ->and((float) $ledgerTx->amount)->toBe(5000.0);

    // 4. Preview now shows both accrued author royalties (600 external fixed, 500 teacher pct)
    $afterPay = collect($this->withHeaders($headers)
        ->getJson('/api/payouts/preview?category=library_author')
        ->assertOk()
        ->json('data'));

    $extRow = $afterPay->firstWhere('recipient_name', $extAuthorName);
    $teacherRow = $afterPay->firstWhere('recipient_teacher_id', $teacher->id);
    expect($extRow)->not->toBeNull()
        ->and((float) $extRow['unpaid_balance'])->toBe(600.0)
        ->and($teacherRow)->not->toBeNull()
        ->and((float) $teacherRow['unpaid_balance'])->toBe(500.0);

    // 5. Settle external author payout (600 DZD) + ledger 'author_payout' + 409 double-pay guard
    $settlePayload = [
        'category' => 'library_author',
        'recipient_key' => $extRow['recipient_key'],
        'recipient_type' => 'author',
        'recipient_name' => $extAuthorName,
        'payment_method' => 'bank_transfer',
        'notes' => 'Royalty settlement batch 1',
        'items' => $extRow['unpaid_items'],
    ];

    $settleRes = $this->withHeaders($headers)
        ->postJson('/api/payouts/settle', $settlePayload)
        ->assertCreated();
    $payoutId = $settleRes->json('payout.id');
    $referenceCode = $settleRes->json('payout.reference_code');
    expect((float) $settleRes->json('payout.payout_amount'))->toBe(600.0);

    $payoutTx = Transaction::withoutGlobalScope('tenant')
        ->where('school_id', $school1->id)
        ->where('reference_type', 'payout')
        ->where('reference_id', $payoutId)
        ->where('type', 'author_payout')
        ->firstOrFail();
    expect($payoutTx->direction)->toBe('out')
        ->and((float) $payoutTx->amount)->toBe(600.0);

    $this->withHeaders($headers)
        ->postJson('/api/payouts/settle', $settlePayload)
        ->assertStatus(409);

    // 6. Export CSV (UTF-8 BOM + reference_code)
    $csvRes = $this->withHeaders($headers)
        ->get('/api/payouts/export?category=library_author')
        ->assertOk();
    expect(strtolower((string) $csvRes->headers->get('content-type')))->toContain('text/csv');
    $csvBody = $csvRes->streamedContent();
    expect(str_starts_with($csvBody, "\xEF\xBB\xBF"))->toBeTrue()
        ->and($csvBody)->toContain($referenceCode);

    // 7. Void payout -> 200, writes payout_reversal ('in'), releases item back to unpaid
    $this->withHeaders($headers)
        ->postJson("/api/payouts/{$payoutId}/void")
        ->assertOk()
        ->assertJsonPath('payout.status', 'voided');

    expect(Payout::findOrFail($payoutId)->status)->toBe('voided')
        ->and(PayoutItem::where('payout_id', $payoutId)->count())->toBe(0);

    $reversalTx = Transaction::withoutGlobalScope('tenant')
        ->where('reference_type', 'payout')
        ->where('reference_id', $payoutId)
        ->where('type', 'payout_reversal')
        ->firstOrFail();
    expect($reversalTx->direction)->toBe('in')
        ->and((float) $reversalTx->amount)->toBe(600.0);

    $afterVoid = collect($this->withHeaders($headers)
        ->getJson('/api/payouts/preview?category=library_author')
        ->assertOk()
        ->json('data'));
    $restoredExtRow = $afterVoid->firstWhere('recipient_name', $extAuthorName);
    expect((float) $restoredExtRow['unpaid_balance'])->toBe(600.0);

    // 8. Ordered product cannot be deleted (422 guard instead of unhandled FK 500)
    $this->withHeaders($headers)
        ->deleteJson("/api/products/{$extProductId}")
        ->assertStatus(422);
});
