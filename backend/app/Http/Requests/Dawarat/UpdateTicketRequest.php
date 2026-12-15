<?php

namespace App\Http\Requests\Dawarat;

use Illuminate\Foundation\Http\FormRequest;

class UpdateTicketRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'row' => ['nullable', 'integer', 'min:0'],
            'seat' => ['nullable', 'integer', 'min:0'],
            'seat_key' => ['nullable', 'string', 'max:120'],
            'seat_label' => ['nullable', 'string', 'max:160'],
            'level_name' => ['nullable', 'string', 'max:80'],
            'section_name' => ['nullable', 'string', 'max:80'],
            'location' => ['nullable', 'string', 'max:255'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'price' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'student_id' => ['sometimes', 'nullable', 'string', 'exists:students,id'],
            'dawarat_id' => ['sometimes', 'nullable', 'string', 'exists:groups,id'],
        ];
    }
}
