<?php

namespace App\Http\Requests\Dawarat;

use Illuminate\Foundation\Http\FormRequest;

class UpdateDawaratRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'annex' => ['required', 'string'],
            'teacher_id' => ['required', 'string', 'exists:teachers,id'],
            'level_id' => ['required', 'string', 'exists:levels,id'],
            'amphi_id' => ['nullable', 'string', 'exists:amphis,id'],
            'module' => ['required', 'string'],
            'capacity' => ['required', 'integer', 'min:0'],
            'nb_session' => ['required', 'integer', 'min:0'],
            'name' => ['required', 'string'],
            'percentage' => ['required', 'integer', 'min:0', 'max:100'],
            'price_per_month' => ['required', 'integer', 'min:0'],
            'uploaded_images' => ['nullable', 'array'],
            'uploaded_images.*' => ['file', 'image'],
            'keep_photo_ids' => ['sometimes', 'nullable', 'array'],
            'keep_photo_ids.*' => ['string'],
        ];
    }
}
