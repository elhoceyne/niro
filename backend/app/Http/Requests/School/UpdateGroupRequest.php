<?php

namespace App\Http\Requests\School;

use Illuminate\Foundation\Http\FormRequest;

class UpdateGroupRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string'],
            'teacher_id' => ['required', 'string', 'exists:teachers,id'],
            'level_id' => ['required', 'string', 'exists:levels,id'],
            'annex' => ['nullable', 'string'],
            'type' => ['required', 'string'],
            'module' => ['required', 'string'],
            'capacity' => ['required', 'integer', 'min:0'],
            'nb_session' => ['required', 'integer', 'min:1'],
            'price_per_month' => ['required', 'integer', 'min:0'],
            'percentage' => ['nullable', 'required_unless:teacher_cut_type,fixed', 'integer', 'between:0,100'],
            'teacher_cut_type' => ['nullable', 'string', 'in:percentage,fixed'],
            'teacher_fixed_cut' => ['nullable', 'required_if:teacher_cut_type,fixed', 'numeric', 'min:0'],
            'teacher_fixed_scope' => ['nullable', 'string', 'in:per_month,per_session'],
            'billing_interval' => ['nullable', 'string', 'in:monthly,weekly,custom_weeks,custom_months,yearly'],
            'billing_interval_count' => ['nullable', 'integer', 'min:1', 'max:52'],
        ];
    }
}
