<?php

use Illuminate\Support\Facades\Broadcast;

/*
|--------------------------------------------------------------------------
| Broadcast Channels
|--------------------------------------------------------------------------
|
| Here you may register all of the event broadcasting channels that your
| application supports. The given channel authorization callbacks are
| used to check if an authenticated user can listen to the channel.
|
*/

Broadcast::channel('notifications.{id}', function ($user, $id) {
    return  $user->id ===  $id;
});
Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return  $user->id ===  $id;
});

Broadcast::channel('elearn.whiteboard.{id}', function ($user, $id) {
    $board = \App\Models\ELearnWhiteboard::withoutGlobalScope('tenant')->find($id);
    if (! $board) {
        return false;
    }

    $access = app(\App\Services\ELearn\ELearnAccessService::class);
    if (! $access->canAccessWhiteboard($user, $board)) {
        return false;
    }

    return [
        'id' => (string) $user->id,
        'name' => trim(($user->firstname ?? '') . ' ' . ($user->lastname ?? '')) ?: ($user->email ?? 'Participant'),
        'role' => $user->role,
        'can_edit' => $access->canEditWhiteboard($user, $board),
    ];
});

Broadcast::channel('elearn.meeting.{id}', function ($user, $id) {
    $meeting = \App\Models\ELearnMeeting::withoutGlobalScope('tenant')->find($id);
    if (! $meeting) {
        return false;
    }

    $access = app(\App\Services\ELearn\ELearnAccessService::class);
    if (! $access->canAccessMeeting($user, $meeting)) {
        return false;
    }

    return [
        'id' => (string) $user->id,
        'name' => trim(($user->firstname ?? '') . ' ' . ($user->lastname ?? '')) ?: ($user->email ?? 'Participant'),
        'role' => $user->role,
        'is_host' => $meeting->host_user_id === $user->id || $access->canManageELearn($user, $meeting->school_id),
    ];
});
