<?php

namespace App\Http\Middleware;

use App\Services\TenantContext;
use Closure;
use Illuminate\Http\Request;

class AuthApiToken
{
    public function handle(Request $request, Closure $next)
    {
        $user = auth('api')->user();

        if (!$user) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $tenant = app(TenantContext::class);
        if ($tenant->hasSchool() && $user->role !== 'admin') {
            $school = $tenant->school();
            $hasAccess = $school->owner_id === $user->id
                || $user->school_id === $school->id
                || $school->members()->where('users.id', $user->id)->exists()
                || \App\Models\NiroEmployeeSchool::query()
                    ->where('employee_user_id', $user->id)
                    ->where('school_id', $school->id)
                    ->exists();

            if (!$hasAccess) {
                return response()->json(['message' => 'You do not have access to this school.'], 403);
            }
        }

        auth()->shouldUse('api');
        $request->setUserResolver(static fn () => $user);
        $request->merge(['user' => $user->toArray()]);

        return $next($request);
    }
}
