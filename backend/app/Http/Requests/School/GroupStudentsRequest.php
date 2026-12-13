<?php

namespace App\Http\Requests\School;

use Illuminate\Foundation\Http\FormRequest;

class GroupStudentsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'students' => ['present', 'array'],
            'students.*' => ['required', 'string', 'exists:students,id'],
        ];
    }
}
