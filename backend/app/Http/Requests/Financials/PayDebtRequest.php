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
            'checkouts' => ['required', 'array', 'min:1'],
            'checkouts.*.id' => ['required', 'uuid', 'distinct'],
            'checkouts.*.paid_price' => ['required', 'numeric', 'gt:0'],
            'checkouts.*.discount' => ['nullable', 'numeric', 'min:0'],
        ];
    }
}
