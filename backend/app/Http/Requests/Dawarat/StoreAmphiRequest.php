<?php

namespace App\Http\Requests\Dawarat;

use Illuminate\Foundation\Http\FormRequest;

class StoreAmphiRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'capacity' => ['required', 'integer'],
            'location' => ['required', 'string', 'max:255'],
            'name' => ['required', 'string', 'max:255', 'unique:amphis,name'],
            'nb_columns' => ['required', 'integer'],
            'nb_rows' => ['required', 'integer'],
            'sections' => ['nullable', 'array'],
            'sections.*.starting_row' => ['required', 'integer'],
            'sections.*.ending_row' => ['required', 'integer'],
            'sections.*.starting_column' => ['required', 'integer'],
            'sections.*.ending_column' => ['required', 'integer'],
        ];
    }
}
