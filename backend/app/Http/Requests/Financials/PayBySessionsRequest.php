<?php

namespace App\Http\Requests\Financials;

use Illuminate\Foundation\Http\FormRequest;

class PayBySessionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'groups' => ['required', 'array', 'min:1'],
            'groups.*.id' => ['required', 'uuid', 'distinct', 'exists:groups,id'],
            'groups.*.paid_price' => ['required', 'numeric', 'min:0'],
            'groups.*.nb_paid_session' => ['required', 'integer', 'min:0'],
        ];
    }
}
