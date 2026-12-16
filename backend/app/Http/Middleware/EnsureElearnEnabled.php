<?php

namespace App\Http\Middleware;

use App\Models\ELearnCourseLesson;
use App\Models\School;
use App\Services\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureElearnEnabled
{
    public function handle(Request $request, Closure $next): Response
    {
        $tenant = app(TenantContext::class);
        $school = $tenant->school();

        $user = auth('api')->user() ?? $request->user();
        if (! $school && $user) {
            $explicitSchoolId = trim((string) ($request->header('X-School-Id', '') ?: $request->query('school_id', '')));
            if ($explicitSchoolId !== '') {
                $school = School::query()->find($explicitSchoolId);
            } elseif ($lessonId = $request->route('lessonId')) {
                $lesson = ELearnCourseLesson::with('course')->find($lessonId);
                if ($lesson?->course?->school_id) {
                    $school = School::query()->find($lesson->course->school_id);
                }
            }

            if (! $school && $user->school_id) {
                $school = School::query()->find($user->school_id);
            }
        }

        if (! $school) {
            if ($user && $user->role === 'admin') {
                return $next($request);
            }

            return response()->json([
                'message' => 'A school context is required for E-Learn operations.',
                'code' => 'ELEARN_SCHOOL_REQUIRED',
            ], 422);
        }

        if (! $school->isElearnEnabled()) {
            return response()->json([
                'message' => 'E-Learn portal is not activated for this school plan.',
                'code' => 'ELEARN_PLAN_REQUIRED',
                'school_id' => $school->id,
                'plan' => $school->plan,
            ], 403);
        }

        return $next($request);
    }
}
