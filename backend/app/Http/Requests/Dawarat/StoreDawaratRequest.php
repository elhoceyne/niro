<?php

namespace App\Http\Requests\Dawarat;

use Illuminate\Foundation\Http\FormRequest;

class StoreDawaratRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'teacher_id' => ['required', 'string', 'exists:teachers,id'],
            'level_id' => ['required', 'string', 'exists:levels,id'],
            'amphi_id' => ['nullable', 'string', 'exists:amphis,id'],
            'annex' => ['required', 'string'],
            'name' => ['required', 'string'],
            'module' => ['required', 'string'],
            'capacity' => ['required', 'integer', 'min:0'],
            'nb_session' => ['required', 'integer', 'min:0'],
            'price_per_month' => ['required', 'integer', 'min:0'],
            'percentage' => ['nullable', 'integer', 'min:0', 'max:100'],
            'type' => ['nullable', 'string'],
            'uploaded_images' => ['nullable', 'array'],
            'uploaded_images.*' => ['file', 'image'],
        ];
    }
}
