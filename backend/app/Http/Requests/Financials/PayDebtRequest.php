<?php

namespace App\Http\Requests\Financials;

use Illuminate\Foundation\Http\FormRequest;

class PayDebtRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'payment_method' => ['nullable', 'string', 'in:cash,wallet,baridimob,ccp,bank_transfer,card,other'],
            'checkouts' => ['required', 'array', 'min:1'],
            'checkouts.*.id' => ['required', 'uuid', 'distinct'],
            'checkouts.*.paid_price' => ['required', 'numeric', 'min:0'],
            'checkouts.*.discount' => ['nullable', 'numeric', 'min:0'],
            'checkouts.*.discount_bearer' => ['nullable', 'string', 'in:school,teacher,both'],
            'checkouts.*.discount_reason' => ['nullable', 'string', 'max:500'],
            'checkouts.*.exclusion_status' => ['nullable', 'string', 'in:none,client_excluded,teacher_excluded,both_excluded'],
            'checkouts.*.notes' => ['nullable', 'string', 'max:500'],
            'checkouts.*.payment_method' => ['nullable', 'string', 'in:cash,wallet,baridimob,ccp,bank_transfer,card,other'],
        ];
    }
}
