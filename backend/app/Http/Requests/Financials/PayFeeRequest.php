<?php

namespace App\Http\Requests\Financials;

use Illuminate\Foundation\Http\FormRequest;

class PayFeeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'student_id' => ['required', 'uuid', 'exists:students,id'],
            'total' => ['required', 'numeric', 'gt:0'],
            'date' => ['required', 'date'],
            'type' => ['required', 'string', 'max:255'],
        ];
    }
}
