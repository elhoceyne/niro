<?php

namespace App\Http\Controllers;

use App\Http\Requests\Core\SendNotificationRequest;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function send(SendNotificationRequest $request)
    {
        $validated = $request->validated();

        $notification = Notification::create([
            'title' => $validated['title'],
            'type' => $validated['type'],
            'content' => $validated['content'],
            'user_id' => $validated['user_id'] ?? $validated['id'] ?? null,
            'displayed' => false,
        ]);

        return response()->json($notification, 200);
    }

    public function index(Request $request)
    {
        $user = User::findOrFail($request->user()->id);
        $notifications = $user->received_notifications()->where('displayed', 0)->get();

        return response()->json([
            'notifications' => $notifications,
            'notify' => $notifications->isNotEmpty(),
        ], 200);
    }

    public function show($id)
    {
        return Notification::findOrFail($id);
    }

    public function all(Request $request)
    {
        $user = User::findOrFail($request->user()->id);
        $notifications = $user->received_notifications()->get();

        return response()->json($notifications, 200);
    }

    public function seen($id)
    {
        $notification = Notification::findOrFail($id);
        $notification->update(['displayed' => true]);

        return response()->json(['message' => 'Notification marked as seen'], 200);
    }

    public function seen_all(Request $request)
    {
        $user = User::findOrFail($request->user()->id);
        $user->received_notifications()->update(['displayed' => true]);

        return response()->json(['message' => 'All notifications marked as seen'], 200);
    }

    public function delete($id)
    {
        $notification = Notification::findOrFail($id);
        $notification->delete();

        return response()->json(['message' => 'Notification deleted'], 200);
    }

    public function delete_all(Request $request)
    {
        $user = User::findOrFail($request->user()->id);
        $user->received_notifications()->where('displayed', 1)->delete();

        return response()->json(['message' => 'Notifications cleared'], 200);
    }
}
