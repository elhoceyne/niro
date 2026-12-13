<?php

namespace App\Http\Requests\Builder;

use Illuminate\Foundation\Http\FormRequest;

class UpdateLandingPageRequest extends FormRequest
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
            'title' => ['sometimes', 'string', 'max:255'],
            'slug' => ['sometimes', 'string', 'max:120', 'alpha_dash'],
            'is_home' => ['nullable', 'boolean'],
            'draft_schema' => ['nullable', 'array'],
            'global_styles' => ['nullable', 'array'],
            'seo' => ['nullable', 'array'],
            'create_revision' => ['nullable', 'boolean'],
            'revision_label' => ['nullable', 'string', 'max:120'],
        ];
    }
}
