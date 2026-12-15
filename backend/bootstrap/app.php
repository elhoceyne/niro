<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withBroadcasting(
        __DIR__.'/../routes/channels.php',
        ['prefix' => 'api', 'middleware' => ['api', 'auth:api']],
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->trustProxies(at: '*');
        $middleware->api(append: [
            \App\Http\Middleware\ResolveTenant::class,
        ]);
        $middleware->alias([
            'auth-api-token' => \App\Http\Middleware\AuthApiToken::class,
            'elearn-enabled' => \App\Http\Middleware\EnsureElearnEnabled::class,
            'query-token-bearer' => \App\Http\Middleware\QueryTokenToBearer::class,
            'school.feature' => \App\Http\Middleware\EnforceSchoolFeature::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
