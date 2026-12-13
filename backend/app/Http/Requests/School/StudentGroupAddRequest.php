<?php

namespace App\Http\Requests\School;

use Illuminate\Foundation\Http\FormRequest;

class StudentGroupAddRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'groups' => ['required', 'array', 'min:1'],
            'groups.*.id' => ['required', 'string', 'exists:groups,id'],
            'groups.*.price_per_month' => ['required', 'numeric', 'min:0'],
            'groups.*.nb_session' => ['required', 'integer', 'min:1'],
            'groups.*.rest_session' => ['required', 'integer', 'min:0'],
            'groups.*.discount' => ['nullable', 'numeric', 'min:0'],
            'groups.*.current_month' => ['required', 'integer', 'min:1'],
            'groups.*.current_nb_session' => ['required', 'integer', 'min:1'],
            'groups.*.percentage' => ['required', 'numeric', 'between:0,100'],
        ];
    }
}
