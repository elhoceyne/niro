<?php

namespace App\Http\Requests\School;

use Illuminate\Foundation\Http\FormRequest;

class RejectSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'explanation' => ['required', 'string'],
        ];
    }
}
