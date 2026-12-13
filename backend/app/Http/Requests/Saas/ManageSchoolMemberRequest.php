<?php

namespace App\Http\Requests\Saas;

use Illuminate\Foundation\Http\FormRequest;

class ManageSchoolMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'user_id' => ['required', 'uuid', 'exists:users,id'],
            'role' => ['nullable', 'string', 'in:owner,admin,staff,teacher,student,parent,member'],
            'department_id' => ['nullable', 'uuid', 'exists:departments,id'],
        ];
    }
}
