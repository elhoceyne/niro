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
            'seat_key' => ['nullable', 'string', 'max:120'],
            'seat_label' => ['nullable', 'string', 'max:160'],
            'level_name' => ['nullable', 'string', 'max:80'],
            'section_name' => ['nullable', 'string', 'max:80'],
            'location' => ['nullable', 'string', 'max:255'],
            'discount' => ['nullable', 'numeric', 'min:0'],
        ];
    }
}
