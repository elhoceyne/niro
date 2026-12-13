<?php

namespace App\Http\Requests\Core;

use Illuminate\Foundation\Http\FormRequest;

class UpdatePostRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'content' => ['required', 'string'],
            'uploaded_images' => ['nullable', 'array'],
            'uploaded_images.*' => ['image', 'mimes:jpeg,png,jpg,webp,gif', 'max:5120'],
            'keep_photo_ids' => ['nullable', 'array'],
            'keep_photo_ids.*' => ['uuid'],
        ];
    }
}
