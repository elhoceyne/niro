<?php

namespace App\Http\Requests\School;

use Illuminate\Foundation\Http\FormRequest;

class MarkPresenceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'presence' => ['required', 'string', 'exists:presences,id'],
            'student' => ['required', 'string', 'exists:students,id'],
            'attendance_mode' => ['nullable', 'string', 'in:regular,guest_other_group,makeup_absence,free_dropin'],
            'source_group_id' => ['nullable', 'string', 'exists:groups,id'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }
}
