<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreUserRequest extends FormRequest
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
            'address' => ['required', 'string', 'max:255'],
            'birthdate' => ['required', 'string', 'max:255'],
            'birthplace' => ['required', 'string', 'max:255'],
            'role' => ['required', 'string', Rule::in(['client', 'student', 'teacher', 'parent', 'employee', 'supervisor', 'admin', 'sub-admin'])],
            'phone_numbers' => ['required', 'array', 'min:1'],
            'phone_numbers.*' => ['required', 'string', 'max:20'],
            'gender' => ['required', 'in:male,female'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'level_id' => ['required_if:role,student', 'nullable', 'exists:levels,id'],
            'modules' => ['nullable', 'array'],
            'modules.*' => ['string'],
            'levels' => ['nullable', 'array'],
            'levels.*' => ['string'],
            'percentage' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string'],
        ];
    }
}
