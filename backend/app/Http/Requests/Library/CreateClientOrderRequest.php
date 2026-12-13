<?php

namespace App\Http\Requests\Library;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CreateClientOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $isNewUser = fn () => !User::where('email', $this->input('email'))->exists();

        return [
            'email' => ['required', 'string', 'email', 'max:255'],
            'firstname' => ['nullable', Rule::requiredIf($isNewUser), 'string', 'max:255'],
            'lastname' => ['nullable', Rule::requiredIf($isNewUser), 'string', 'max:255'],
            'birthdate' => ['nullable', Rule::requiredIf($isNewUser), 'string', 'max:255'],
            'birthplace' => ['nullable', Rule::requiredIf($isNewUser), 'string', 'max:255'],
            'role' => ['nullable', 'string'],
            'gender' => ['nullable', 'in:male,female'],
            'phone_numbers' => ['nullable', 'array'],
            'phone_numbers.*' => ['required', 'string', 'max:20'],
            'wilaya' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:255'],
            'street' => ['nullable', 'string', 'max:255'],
            'modules' => ['nullable', 'array'],
            'levels' => ['nullable', 'array'],
            'percentage' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'level_id' => ['nullable', 'string', 'exists:levels,id'],
            'products' => ['nullable', 'array'],
            'products.*.id' => ['required', 'uuid'],
            'products.*.qte' => ['required', 'integer', 'min:1'],
        ];
    }
}
