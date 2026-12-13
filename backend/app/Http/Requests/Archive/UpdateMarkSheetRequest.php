<?php

namespace App\Http\Requests\Archive;

use Illuminate\Foundation\Http\FormRequest;

class UpdateMarkSheetRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'year' => ['required', 'integer', 'min:2000', 'max:2100'],
            'season' => ['required', 'string', 'in:Spring,Summer,Autumn,Winter'],
            'mark' => ['required', 'numeric', 'between:0,20'],
            'notes' => ['nullable', 'string'],
            'level_id' => ['required', 'exists:levels,id'],
            'student_id' => ['required', 'exists:students,id'],
        ];
    }
}
