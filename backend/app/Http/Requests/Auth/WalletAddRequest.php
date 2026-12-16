<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class WalletAddRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'amount' => ['required', 'numeric', 'gt:0'],
            'date' => ['nullable', 'date'],
            'type' => ['nullable', 'string', 'in:deposit,withdraw'],
            'user_id' => ['nullable', 'uuid', 'exists:users,id'],
            'user' => ['nullable', 'array'],
            'user.id' => ['nullable', 'uuid', 'exists:users,id'],
            'payment_method' => ['nullable', 'string', 'in:cash,bank_transfer,card,ccp,baridimob'],
        ];
    }
}
