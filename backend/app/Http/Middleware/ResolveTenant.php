<?php

namespace App\Http\Middleware;

use App\Models\Department;
use App\Models\School;
use App\Services\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolveTenant
{
    public function __construct(
        protected TenantContext $tenantContext
    ) {
    }

    public function handle(Request $request, Closure $next): Response
    {
        $this->tenantContext->clear();

        $school = $this->resolveSchool($request);

        if ($school !== null) {
            $this->tenantContext->setSchool($school);

            $departmentId = trim((string) $request->header('X-Department-Id', ''));
            if ($departmentId !== '') {
                $department = Department::query()
                    ->where('id', $departmentId)
                    ->where('school_id', $school->id)
                    ->first();

                if ($department !== null) {
                    $this->tenantContext->setDepartment($department);
                }
            }
        }

        return $next($request);
    }

    protected function resolveSchool(Request $request): ?School
    {
        $schoolId = trim((string) $request->header('X-School-Id', ''));
        if ($schoolId !== '') {
            $school = School::query()->where('id', $schoolId)->first();
            if ($school !== null) {
                return $school;
            }
        }

        $schoolSlug = trim((string) ($request->header('X-School-Slug', '') ?: $request->query('school_slug', '')));
        if ($schoolSlug !== '') {
            $school = School::query()->where('slug', $schoolSlug)->first();
            if ($school !== null) {
                return $school;
            }
        }

        $host = strtolower(trim((string) $request->getHost()));
        if ($host !== '' && ! in_array($host, ['localhost', '127.0.0.1', '::1'], true)) {
            return School::query()->where('domain', $host)->first();
        }

        return null;
    }
}
