<?php

namespace App\Http\Requests\AiAgent;

use Illuminate\Foundation\Http\FormRequest;

class ToggleKillSwitchRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'killed' => ['required', 'boolean'],
            'reason' => ['nullable', 'string', 'max:500'],
            'duration_minutes' => ['nullable', 'integer', 'min:1', 'max:43200'],
        ];
    }
}
