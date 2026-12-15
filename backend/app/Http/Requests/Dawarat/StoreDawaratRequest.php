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
            'teacher_cut_type' => ['nullable', 'string', 'in:percentage,fixed'],
            'teacher_fixed_cut' => ['nullable', 'numeric', 'min:0'],
            'type' => ['nullable', 'string'],
            'uploaded_images' => ['nullable', 'array'],
            'uploaded_images.*' => ['file', 'image'],
            'session_teachers' => ['nullable', 'array'],
            'session_teachers.*.teacher_id' => ['required_with:session_teachers', 'string', 'exists:teachers,id'],
            'session_teachers.*.cut_type' => ['required_with:session_teachers', 'string', 'in:percentage,fixed'],
            'session_teachers.*.cut_value' => ['required_with:session_teachers', 'numeric', 'min:0'],
            'session_teachers.*.notes' => ['nullable', 'string', 'max:500'],
            'session_teachers.*.schedule_session_id' => ['nullable', 'string', 'exists:schedule_sessions,id'],
        ];
    }
}
