<?php

namespace App\Http\Requests\Archive;

use Illuminate\Foundation\Http\FormRequest;

class AddMarkRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'mark_sheet_id' => ['nullable', 'exists:mark_sheets,id'],
            'module' => ['required', 'string'],
            'coefficient' => ['required', 'numeric', 'min:0'],
            'mark' => ['required', 'numeric', 'between:0,100'],
            'notes' => ['nullable', 'string'],
        ];
    }
}
