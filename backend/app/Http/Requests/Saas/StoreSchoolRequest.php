<?php

namespace App\Http\Requests\Saas;

use Illuminate\Foundation\Http\FormRequest;

class StoreSchoolRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:120', 'alpha_dash', 'unique:schools,slug'],
            'domain' => ['nullable', 'string', 'max:255', 'unique:schools,domain'],
            'tagline' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'logo_url' => ['nullable', 'string', 'max:500'],
            'primary_color' => ['nullable', 'string', 'max:32'],
            'secondary_color' => ['nullable', 'string', 'max:32'],
            'plan' => ['nullable', 'string', 'in:starter,pro,elearn,enterprise'],
            'elearn_enabled' => ['nullable', 'boolean'],
            'feature_flags' => ['nullable', 'array'],
            'feature_flags.*' => ['boolean'],
            'max_departments' => ['nullable', 'integer', 'min:1', 'max:200'],
            'max_students' => ['nullable', 'integer', 'min:10', 'max:100000'],
            'seed_defaults' => ['nullable', 'boolean'],
            'settings' => ['nullable', 'array'],
            'module_scopes' => ['nullable', 'array'],
            'module_scopes.*' => ['nullable', 'string', 'in:global,department'],
            'settings.module_scopes' => ['nullable', 'array'],
            'settings.module_scopes.*' => ['nullable', 'string', 'in:global,department'],
        ];
    }
}
