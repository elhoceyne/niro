<?php

namespace App\Http\Requests\Dawarat;

use Illuminate\Foundation\Http\FormRequest;

class RemoveDawaratPresenceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'presence' => ['required', 'string', 'exists:presences,id'],
            'student' => ['required', 'string', 'exists:students,id'],
        ];
    }
}
