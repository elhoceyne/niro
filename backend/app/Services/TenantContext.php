<?php

namespace App\Services;

use App\Models\Department;
use App\Models\School;
use Illuminate\Container\Attributes\Scoped;

#[Scoped]
class TenantContext
{
    protected ?School $school = null;

    protected ?Department $department = null;

    public function setSchool(?School $school): void
    {
        if ($this->department !== null && ($school === null || $this->department->school_id !== $school->id)) {
            $this->department = null;
        }

        $this->school = $school;
    }

    public function school(): ?School
    {
        return $this->school;
    }

    public function schoolId(): ?string
    {
        return $this->school?->id;
    }

    public function hasSchool(): bool
    {
        return $this->school !== null;
    }

    public function setDepartment(?Department $department): void
    {
        $this->department = $department;
    }

    public function department(): ?Department
    {
        return $this->department;
    }

    public function departmentId(): ?string
    {
        return $this->department?->id;
    }

    public function clear(): void
    {
        $this->school = null;
        $this->department = null;
    }
}
