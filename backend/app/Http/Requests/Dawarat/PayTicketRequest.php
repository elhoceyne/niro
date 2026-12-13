<?php

namespace App\Http\Requests\Dawarat;

use Illuminate\Foundation\Http\FormRequest;

class PayTicketRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'user' => ['sometimes', 'array'],
            'user.id' => ['sometimes', 'string', 'exists:users,id'],
            'discount' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:500'],
        ];
    }
}
