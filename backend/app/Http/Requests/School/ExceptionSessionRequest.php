<?php

namespace App\Http\Requests\School;

use Illuminate\Foundation\Http\FormRequest;

class ExceptionSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'date' => ['required', 'date'],
        ];
    }
}
