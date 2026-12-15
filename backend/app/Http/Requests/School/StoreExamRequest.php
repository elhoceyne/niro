<?php

namespace App\Http\Requests\School;

use Illuminate\Foundation\Http\FormRequest;

class StoreExamRequest extends FormRequest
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
            'date' => ['required', 'date'],
            'course_id' => ['nullable', 'uuid', 'exists:elearn_courses,id'],
            'exam_format' => ['nullable', 'string', 'in:qcm,qcs,mixed'],
            'questions' => ['required', 'array', 'min:1'],
            'questions.*.nb_choice' => ['required', 'integer', 'min:1'],
            'questions.*.content' => ['required', 'string'],
            'questions.*.answer' => ['required', 'string'],
            'questions.*.choices' => ['required', 'array', 'min:1'],
            'questions.*.choices.*.content' => ['required', 'string'],
            'questions.*.audio' => ['nullable', 'file'],
        ];
    }
}
