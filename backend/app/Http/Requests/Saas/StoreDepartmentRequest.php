<?php

namespace App\Http\Requests\Saas;

use Illuminate\Foundation\Http\FormRequest;

class StoreDepartmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:120', 'alpha_dash'],
            'type' => ['nullable', 'string', 'in:school,academy,profession,dawarat,library,custom'],
            'description' => ['nullable', 'string'],
            'icon' => ['nullable', 'string', 'max:100'],
            'accent_color' => ['nullable', 'string', 'max:32'],
            'annex_key' => ['nullable', 'string', 'max:100'],
            'location_type' => ['nullable', 'string', 'in:physical,virtual'],
            'is_default' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'seed_landing_page' => ['nullable', 'boolean'],
            'settings' => ['nullable', 'array'],
        ];
    }
}
