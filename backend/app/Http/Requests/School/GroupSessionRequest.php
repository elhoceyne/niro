<?php

namespace App\Http\Requests\School;

use Illuminate\Foundation\Http\FormRequest;

class GroupSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'classroom' => ['required', 'string'],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['required', 'date', 'after:starts_at'],
            'repeating' => ['required', 'string', 'in:once,daily,weekly,monthly'],
        ];
    }
}
