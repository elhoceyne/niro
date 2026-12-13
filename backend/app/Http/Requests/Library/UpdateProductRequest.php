<?php

namespace App\Http\Requests\Library;

use Illuminate\Foundation\Http\FormRequest;

class UpdateProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'price' => ['required', 'numeric', 'min:0'],
            'qte' => ['required', 'numeric', 'min:0'],
            'description' => ['nullable', 'string'],
            'purchase_date' => ['nullable', 'date'],
            'purchase_price' => ['nullable', 'numeric', 'min:0'],
            'tags' => ['nullable', 'string'],
            'level' => ['nullable', 'string', 'max:255'],
            'pictures' => ['nullable', 'array'],
            'pictures.*' => ['file', 'image'],
            'keep_photo_ids' => ['sometimes', 'nullable', 'array'],
            'keep_photo_ids.*' => ['string'],
        ];
    }
}
