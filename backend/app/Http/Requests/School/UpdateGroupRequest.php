<?php

namespace App\Http\Requests\School;

use Illuminate\Foundation\Http\FormRequest;

class UpdateGroupRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string'],
            'teacher_id' => ['required', 'string', 'exists:teachers,id'],
            'level_id' => ['required', 'string', 'exists:levels,id'],
            'annex' => ['nullable', 'string'],
            'type' => ['required', 'string'],
            'module' => ['required', 'string'],
            'capacity' => ['required', 'integer', 'min:0'],
            'nb_session' => ['required', 'integer', 'min:1'],
            'price_per_month' => ['required', 'integer', 'min:0'],
            'percentage' => ['required', 'integer', 'between:0,100'],
        ];
    }
}
