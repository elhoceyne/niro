<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CreateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('role') && is_string($this->input('role'))) {
            $this->merge([
                'role' => strtolower($this->input('role')),
            ]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'id' => ['required', 'uuid', 'unique:users,id'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'firstname' => ['required', 'string', 'max:255'],
            'lastname' => ['required', 'string', 'max:255'],
            'birthdate' => ['required', 'string', 'max:255'],
            'birthplace' => ['required', 'string', 'max:255'],
            'role' => ['required', 'string', Rule::in(['client', 'student', 'teacher', 'parent', 'employee', 'supervisor', 'admin', 'sub-admin'])],
            'phone_numbers' => ['nullable', 'array'],
            'phone_numbers.*' => ['string', 'max:20'],
            'gender' => ['required', 'in:male,female'],
            'address' => ['required', 'string', 'max:255'],
            'level_id' => ['required_if:role,student', 'nullable', 'exists:levels,id'],
            'password' => ['nullable', 'string'],
        ];
    }
}
