<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class UpdateUserRequest extends FormRequest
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
            'gender' => ['required', 'in:male,female'],
            'phone_numbers' => ['nullable', 'array'],
            'phone_numbers.*' => ['string', 'max:20'],
            'level_id' => ['nullable', 'exists:levels,id'],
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
