<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'firebase' => [
        'project_id' => env('FIREBASE_PROJECT_ID', 'niro-f374d'),
    ],

    'gemini' => [
        'api_key' => env('GOOGLE_GEMINI_API_KEY'),
        'project' => env('GOOGLE_GEMINI_PROJECT', 'projects/31768522049'),
        'base_url' => env('GOOGLE_GEMINI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta'),
        'model' => env('GOOGLE_GEMINI_MODEL', 'gemini-3.5-flash-lite'),
        'router_model' => env('GOOGLE_GEMINI_ROUTER_MODEL', 'gemini-3.5-flash-lite'),
        'kill_switch' => filter_var(env('GOOGLE_GEMINI_KILL_SWITCH', false), FILTER_VALIDATE_BOOLEAN),
    ],

    'webrtc' => [
        'ice_servers' => json_decode(
            env('WEBRTC_ICE_SERVERS', '[{"urls":["stun:stun.l.google.com:19302","stun:stun1.l.google.com:19302"]}]'),
            true
        ) ?: [['urls' => ['stun:stun.l.google.com:19302']]],
    ],

];
