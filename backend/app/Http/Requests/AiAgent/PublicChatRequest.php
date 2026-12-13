<?php

namespace App\Http\Requests\AiAgent;

use Illuminate\Foundation\Http\FormRequest;

class PublicChatRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'message' => ['required', 'string', 'min:1', 'max:1500'],
            'session_id' => ['nullable', 'uuid'],
            'department_id' => ['nullable', 'uuid', 'exists:departments,id'],
            'department_slug' => ['nullable', 'string', 'max:120'],
            'visitor_key' => ['nullable', 'string', 'max:120'],
        ];
    }
}
