<?php

namespace App\Http\Requests\Dawarat;

use Illuminate\Foundation\Http\FormRequest;

class StoreTicketRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'student_id' => ['required', 'string', 'exists:students,id'],
            'dawarat_id' => ['required', 'string', 'exists:groups,id'],
            'row' => ['nullable', 'integer', 'min:0'],
            'seat' => ['nullable', 'integer', 'min:0'],
            'location' => ['nullable', 'string', 'max:255'],
            'discount' => ['nullable', 'numeric', 'min:0'],
        ];
    }
}
