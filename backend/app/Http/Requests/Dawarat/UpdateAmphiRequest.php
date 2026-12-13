<?php

namespace App\Http\Requests\Dawarat;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAmphiRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $amphiId = $this->route('id');

        return [
            'capacity' => ['required', 'integer'],
            'location' => ['required', 'string', 'max:255'],
            'name' => ['required', 'string', 'max:255', Rule::unique('amphis', 'name')->ignore($amphiId)],
            'nb_columns' => ['required', 'integer'],
            'nb_rows' => ['required', 'integer'],
            'sections' => ['nullable', 'array'],
            'sections.*.id' => ['sometimes', 'nullable', 'exists:sections,id'],
            'sections.*.starting_row' => ['required', 'integer'],
            'sections.*.ending_row' => ['required', 'integer'],
            'sections.*.starting_column' => ['required', 'integer'],
            'sections.*.ending_column' => ['required', 'integer'],
        ];
    }
}
