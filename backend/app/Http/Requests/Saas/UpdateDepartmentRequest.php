<?php

namespace App\Http\Requests\Saas;

use Illuminate\Foundation\Http\FormRequest;

class UpdateDepartmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => ['sometimes', 'nullable', 'string', 'max:120', 'alpha_dash'],
            'type' => ['sometimes', 'nullable', 'string', 'in:school,academy,profession,dawarat,library,custom'],
            'description' => ['sometimes', 'nullable', 'string'],
            'icon' => ['sometimes', 'nullable', 'string', 'max:100'],
            'accent_color' => ['sometimes', 'nullable', 'string', 'max:32'],
            'annex_key' => ['sometimes', 'nullable', 'string', 'max:100'],
            'location_type' => ['sometimes', 'nullable', 'string', 'in:physical,virtual'],
            'is_default' => ['sometimes', 'nullable', 'boolean'],
            'is_active' => ['sometimes', 'nullable', 'boolean'],
            'sort_order' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'settings' => ['sometimes', 'nullable', 'array'],
        ];
    }
}
