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
            'ownership_type' => ['nullable', 'string', 'in:school,teacher,author'],
            'author_teacher_id' => ['nullable', 'uuid'],
            'author_name' => ['nullable', 'string', 'max:255'],
            'author_cut_type' => ['nullable', 'string', 'in:percentage,fixed'],
            'author_cut_value' => ['nullable', 'numeric', 'min:0'],
            'pictures' => ['nullable', 'array'],
            'pictures.*' => ['file', 'image'],
            'keep_photo_ids' => ['sometimes', 'nullable', 'array'],
            'keep_photo_ids.*' => ['string'],
        ];
    }
}
