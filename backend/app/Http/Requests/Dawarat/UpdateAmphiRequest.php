<?php

namespace App\Http\Requests\Dawarat;

use App\Services\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAmphiRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $amphiId = $this->route('id');
        $schoolId = app(TenantContext::class)->schoolId() ?? $this->user()?->school_id;

        return [
            'capacity' => ['nullable', 'integer', 'min:1'],
            'location' => ['required', 'string', 'max:255'],
            'name' => [
                'required',
                'string',
                'max:255',
                Rule::unique('amphis', 'name')
                    ->ignore($amphiId)
                    ->when($schoolId, fn ($r) => $r->where('school_id', $schoolId)),
            ],
            'venue_type' => ['nullable', 'string', 'in:classroom_2d,lecture_hall,amphitheater,multi_level_theater,custom'],
            'nb_columns' => ['nullable', 'integer', 'min:1', 'max:100'],
            'nb_rows' => ['nullable', 'integer', 'min:1', 'max:100'],
            'layout_json' => ['nullable', 'array'],
            'sections' => ['nullable', 'array'],
            'sections.*.id' => ['sometimes', 'nullable', 'exists:sections,id'],
            'sections.*.starting_row' => ['required_with:sections', 'integer', 'min:0'],
            'sections.*.ending_row' => ['required_with:sections', 'integer', 'min:0'],
            'sections.*.starting_column' => ['required_with:sections', 'integer', 'min:0'],
            'sections.*.ending_column' => ['required_with:sections', 'integer', 'min:0'],
        ];
    }
}
