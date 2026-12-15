<?php

namespace App\Http\Requests\School;

use Illuminate\Foundation\Http\FormRequest;

class GroupSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'classroom' => ['required', 'string'],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['required', 'date', 'after:starts_at'],
            'repeating' => ['required', 'string', 'in:once,daily,weekly,monthly'],
            'session_category' => ['nullable', 'string', 'in:paid,recovery_teacher_absence,free_extra,early_reschedule'],
            'original_date' => ['nullable', 'date'],
            'room_department_id' => ['nullable', 'uuid'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }
}
