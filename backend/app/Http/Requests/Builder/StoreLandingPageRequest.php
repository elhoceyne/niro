<?php

namespace App\Http\Requests\Builder;

use Illuminate\Foundation\Http\FormRequest;

class StoreLandingPageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'school_id' => ['required', 'uuid', 'exists:schools,id'],
            'department_id' => ['nullable', 'uuid', 'exists:departments,id'],
            'title' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:120', 'alpha_dash'],
            'is_home' => ['nullable', 'boolean'],
            'template_id' => ['nullable', 'uuid', 'exists:landing_page_templates,id'],
            'preset_key' => ['nullable', 'string', 'max:100'],
            'draft_schema' => ['nullable', 'array'],
            'global_styles' => ['nullable', 'array'],
            'seo' => ['nullable', 'array'],
            'status' => ['nullable', 'in:draft,published'],
        ];
    }
}
