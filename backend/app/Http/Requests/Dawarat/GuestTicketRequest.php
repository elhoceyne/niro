<?php

namespace App\Http\Requests\Dawarat;

use Illuminate\Foundation\Http\FormRequest;

class GuestTicketRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $updates = [];

        if ($this->filled('name') && (! $this->filled('firstname') || ! $this->filled('lastname'))) {
            $parts = preg_split('/\s+/', trim((string) $this->input('name')), 2);
            if (! $this->filled('lastname')) {
                $updates['lastname'] = $parts[0] ?? '';
            }
            if (! $this->filled('firstname')) {
                $updates['firstname'] = $parts[1] ?? ($parts[0] ?? '');
            }
        }

        if ($this->has('phone_numbers') && ! is_array($this->input('phone_numbers'))) {
            $phone = trim((string) $this->input('phone_numbers'));
            $updates['phone_numbers'] = $phone !== '' ? [$phone] : [];
        }

        if (! empty($updates)) {
            $this->merge($updates);
        }
    }

    public function rules(): array
    {
        return [
            'firstname' => ['required', 'string', 'max:255'],
            'lastname' => ['required', 'string', 'max:255'],
            'birthdate' => ['nullable', 'string', 'max:255'],
            'birthplace' => ['nullable', 'string', 'max:255'],
            'phone_numbers' => ['required', 'array', 'min:1'],
            'phone_numbers.*' => ['required', 'string', 'max:20'],
            'gender' => ['required', 'in:male,female'],
            'email' => ['required', 'string', 'email', 'max:255'],
            'level_id' => ['required', 'string', 'exists:levels,id'],
            'dawarat_id' => ['required', 'string', 'exists:groups,id'],
            'row' => ['nullable', 'integer', 'min:0'],
            'seat' => ['nullable', 'integer', 'min:0'],
            'seat_key' => ['nullable', 'string', 'max:120'],
            'seat_label' => ['nullable', 'string', 'max:160'],
            'level_name' => ['nullable', 'string', 'max:80'],
            'section_name' => ['nullable', 'string', 'max:80'],
        ];
    }
}
