<?php

namespace App\Http\Requests\Library;

use Illuminate\Foundation\Http\FormRequest;

class OrderPayRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'total' => ['nullable', 'numeric', 'min:0'],
        ];
    }
}
