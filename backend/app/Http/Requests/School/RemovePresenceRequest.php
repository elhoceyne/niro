<?php

namespace App\Http\Requests\School;

use Illuminate\Foundation\Http\FormRequest;

class RemovePresenceRequest extends FormRequest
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
