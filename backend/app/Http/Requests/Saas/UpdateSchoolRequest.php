<?php

namespace App\Http\Requests\Saas;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSchoolRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $schoolId = $this->route('id') ?? $this->route('school') ?? $this->route('schoolId');

        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => [
                'sometimes',
                'nullable',
                'string',
                'max:120',
                'alpha_dash',
                Rule::unique('schools', 'slug')->ignore($schoolId),
            ],
            'domain' => [
                'sometimes',
                'nullable',
                'string',
                'max:255',
                Rule::unique('schools', 'domain')->ignore($schoolId),
            ],
            'tagline' => ['sometimes', 'nullable', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'logo_url' => ['sometimes', 'nullable', 'string', 'max:500'],
            'primary_color' => ['sometimes', 'nullable', 'string', 'max:32'],
            'secondary_color' => ['sometimes', 'nullable', 'string', 'max:32'],
            'plan' => ['sometimes', 'nullable', 'string', 'in:starter,pro,elearn,enterprise'],
            'elearn_enabled' => ['sometimes', 'nullable', 'boolean'],
            'feature_flags' => ['sometimes', 'nullable', 'array'],
            'feature_flags.*' => ['boolean'],
            'status' => ['sometimes', 'required', 'string', 'in:pending,trial,active,suspended,rejected'],
            'max_departments' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:200'],
            'max_students' => ['sometimes', 'nullable', 'integer', 'min:10', 'max:100000'],
            'settings' => ['sometimes', 'nullable', 'array'],
            'module_scopes' => ['sometimes', 'nullable', 'array'],
            'module_scopes.*' => ['nullable', 'string', 'in:global,department'],
            'settings.module_scopes' => ['sometimes', 'nullable', 'array'],
            'settings.module_scopes.*' => ['nullable', 'string', 'in:global,department'],
        ];
    }
}
