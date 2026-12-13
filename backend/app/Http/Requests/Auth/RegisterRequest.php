<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RegisterRequest extends FormRequest
{
    use NormalizesUserInput;

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->normalizeRoleAndPhones();
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'firstname' => ['required', 'string', 'max:255'],
            'lastname' => ['required', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'birthdate' => ['required', 'string', 'max:255'],
            'birthplace' => ['required', 'string', 'max:255'],
            'role' => ['required', 'string', Rule::in(['student', 'supervisor', 'client'])],
            'phone_numbers' => ['nullable', 'array'],
            'phone_numbers.*' => ['string', 'max:20'],
            'gender' => ['required', 'in:male,female'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'confirmed'],
            'level_id' => ['required_if:role,student', 'nullable', 'exists:levels,id'],
        ];
    }
}
