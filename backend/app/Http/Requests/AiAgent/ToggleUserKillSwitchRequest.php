<?php

namespace App\Http\Requests\AiAgent;

use Illuminate\Foundation\Http\FormRequest;

class ToggleUserKillSwitchRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'target_id' => ['required', 'string', 'max:120'],
            'killed' => ['required', 'boolean'],
            'global' => ['nullable', 'boolean'],
            'reason' => ['nullable', 'string', 'max:500'],
            'duration_minutes' => ['nullable', 'integer', 'min:1', 'max:43200'],
        ];
    }
}
