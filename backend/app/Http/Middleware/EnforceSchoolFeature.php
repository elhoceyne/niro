<?php

namespace App\Http\Middleware;

use App\Models\School;
use App\Services\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnforceSchoolFeature
{
    public function handle(Request $request, Closure $next, string $feature): Response
    {
        $user = $request->user() ?? auth('api')->user();
        if ($user && $user->role === 'admin') {
            return $next($request);
        }

        $tenant = app(TenantContext::class);
        $school = $tenant->school();

        if (! $school && $request->route('schoolId')) {
            $school = School::find($request->route('schoolId'));
        }
        if (! $school && $user && $user->school_id) {
            $school = School::find($user->school_id);
        }

        if ($school && ! $school->isFeatureEnabled($feature)) {
            return response()->json([
                'message' => "The {$feature} feature is disabled for this school.",
                'feature' => $feature,
            ], 403);
        }

        return $next($request);
    }
}
