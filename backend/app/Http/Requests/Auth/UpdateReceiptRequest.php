<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class UpdateReceiptRequest extends FormRequest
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
            'total' => ['required', 'numeric', 'min:0'],
            'type' => ['required', 'string', 'max:255'],
            'user_id' => ['nullable', 'uuid', 'exists:users,id', 'required_without:id'],
            'id' => ['nullable', 'uuid', 'exists:users,id', 'required_without:user_id'],
        ];
    }
}
