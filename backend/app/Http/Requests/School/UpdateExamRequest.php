<?php

namespace App\Http\Requests\School;

use Illuminate\Foundation\Http\FormRequest;

class UpdateExamRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string'],
            'duration' => ['required', 'integer', 'min:0'],
            'nb_question' => ['required', 'integer', 'min:1'],
            'status' => ['sometimes', 'string', 'in:pending,opened,closed'],
            'course_id' => ['sometimes', 'nullable', 'uuid', 'exists:elearn_courses,id'],
            'exam_format' => ['sometimes', 'nullable', 'string', 'in:qcm,qcs,mixed'],
        ];
    }
}
