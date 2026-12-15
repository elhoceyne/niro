<?php

namespace App\Http\Requests\Auth;

use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreUserRequest extends FormRequest
{
    use NormalizesUserInput;

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->normalizeRoleAndPhones();
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'firstname' => ['required', 'string', 'max:255'],
            'lastname' => ['required', 'string', 'max:255'],
            'address' => ['required', 'string', 'max:255'],
            'birthdate' => ['required', 'string', 'max:255'],
            'birthplace' => ['required', 'string', 'max:255'],
            'role' => ['required', 'string', Rule::in(['client', 'student', 'teacher', 'parent', 'employee', 'supervisor', 'admin', 'sub-admin'])],
            'phone_numbers' => ['required', 'array', 'min:1'],
            'phone_numbers.*' => ['required', 'string', 'max:20'],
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
            'level_id' => ['required_if:role,student', 'nullable', 'exists:levels,id'],
            'modules' => ['nullable', 'array'],
            'modules.*' => ['string'],
            'levels' => ['nullable', 'array'],
            'levels.*' => ['string'],
            'percentage' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string'],
        ];
    }
}
