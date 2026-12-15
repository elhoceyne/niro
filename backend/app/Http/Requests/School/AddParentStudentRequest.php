<?php

namespace App\Http\Requests\School;

use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Foundation\Http\FormRequest;

class AddParentStudentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'firstname' => ['required', 'string', 'max:255'],
            'lastname' => ['required', 'string', 'max:255'],
            'address' => ['required', 'string', 'max:255'],
            'birthdate' => ['required', 'string', 'max:255'],
            'birthplace' => ['required', 'string', 'max:255'],
            'phone_numbers' => ['nullable', 'array'],
            'phone_numbers.*' => ['string'],
            'gender' => ['required', 'in:male,female'],
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    $email = strtolower(trim((string) $value));
                    if ($email === '') {
                        return;
                    }
                    $existing = User::whereRaw('LOWER(email) = ?', [$email])->first();
                    if (! $existing) {
                        return;
                    }
                    $authUser = auth('api')->user() ?? $this->user();
                    $activeSchoolId = app(TenantContext::class)->schoolId()
                        ?? ($authUser && $authUser->role !== 'admin' ? $authUser->school_id : null);
                    if (! $activeSchoolId || $existing->belongsToSchool((string) $activeSchoolId)) {
                        $fail('The email has already been taken in this school.');
                    }
                },
            ],
        ];
    }
}
