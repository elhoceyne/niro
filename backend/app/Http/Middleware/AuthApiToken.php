<?php

namespace App\Http\Middleware;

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

        auth()->shouldUse('api');
        $request->setUserResolver(static fn () => $user);
        $request->merge(['user' => $user->toArray()]);

        return $next($request);
    }
}
