<?php

namespace App\Http\Requests\Core;

use Illuminate\Foundation\Http\FormRequest;

class UpdateMessageRequest extends FormRequest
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
            'content' => ['required'],
            'from' => ['required', 'uuid', 'exists:users,id'],
            'to' => ['required', 'uuid', 'exists:users,id'],
        ];
    }
}
