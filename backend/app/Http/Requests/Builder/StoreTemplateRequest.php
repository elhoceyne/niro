<?php

namespace App\Http\Requests\Builder;

use Illuminate\Foundation\Http\FormRequest;

class StoreTemplateRequest extends FormRequest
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
            'school_id' => ['nullable', 'uuid', 'exists:schools,id'],
            'name' => ['required', 'string', 'max:255'],
            'category' => ['nullable', 'in:page,section,hero,pricing,features,school,academy,profession,dawarat,library'],
            'description' => ['nullable', 'string'],
            'thumbnail' => ['nullable', 'string', 'max:500'],
            'schema' => ['required', 'array'],
            'global_styles' => ['nullable', 'array'],
            'is_global' => ['nullable', 'boolean'],
        ];
    }
}
