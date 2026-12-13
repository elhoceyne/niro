<?php

namespace App\Http\Requests\School;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreLevelRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'education' => [
                'required',
                'string',
                Rule::unique('levels', 'education')->where(function ($query) {
                    return $query->where('year', $this->input('year'))
                        ->where('specialty', $this->input('specialty'));
                }),
            ],
            'specialty' => ['nullable', 'string'],
            'year' => ['required', 'integer'],
        ];
    }
}
