<?php

namespace App\Http\Requests\School;

use App\Services\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateLevelRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'education' => [
                'required',
                'string',
                Rule::unique('levels', 'education')
                    ->where(function ($query) {
                        return $query
                            ->where('school_id', app(TenantContext::class)->schoolId())
                            ->where('year', $this->input('year'))
                            ->where('specialty', $this->input('specialty'));
                    })
                    ->ignore($this->route('id')),
            ],
            'specialty' => ['nullable', 'string'],
            'year' => ['required', 'integer'],
        ];
    }
}
