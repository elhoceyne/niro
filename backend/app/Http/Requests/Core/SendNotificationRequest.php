<?php

namespace App\Http\Requests\Core;

use Illuminate\Foundation\Http\FormRequest;

class SendNotificationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'type' => ['required', 'string', 'max:255'],
            'content' => ['required', 'string'],
            'id' => ['nullable', 'uuid', 'exists:users,id'],
            'user_id' => ['nullable', 'uuid', 'exists:users,id'],
        ];
    }
}
