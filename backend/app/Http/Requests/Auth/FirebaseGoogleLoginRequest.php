<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class FirebaseGoogleLoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'id_token' => ['required', 'string'],
            'location' => ['nullable', 'string', 'max:255'],
            'userAgent' => ['nullable', 'string', 'max:512'],
            'remember_me' => ['nullable', 'boolean'],
            'role' => ['nullable', 'string', 'in:student,supervisor,client'],
        ];
    }
}
