<?php

namespace App\Http\Controllers\Api\ELearn;

use App\Events\ELearn\MeetingSignalBroadcast;
use App\Http\Controllers\Api\ELearn\Concerns\ResolvesELearnContext;
use App\Http\Controllers\Controller;
use App\Models\ELearnMeeting;
use App\Models\ELearnMeetingParticipant;
use App\Models\ELearnMeetingSignal;
use App\Models\ELearnWhiteboard;
use App\Services\ELearn\ELearnAccessService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MeetingController extends Controller
{
    use ResolvesELearnContext;

    public function __construct(
        protected ELearnAccessService $access
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $search = strtolower(trim((string) $request->query('search', '')));
        $accessMode = $request->query('access_mode');
        $deliveryMode = $request->query('delivery_mode');
        $status = $request->query('status');

        $meetings = ELearnMeeting::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->with(['host', 'department', 'whiteboard', 'sessionGroups.group', 'invites.user'])
            ->withCount(['participants as active_participants_count' => fn ($q) => $q->whereNull('left_at')])
            ->when($accessMode, fn ($q) => $q->where('access_mode', $accessMode))
            ->when($deliveryMode, fn ($q) => $q->where('delivery_mode', $deliveryMode))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($search !== '', function ($q) use ($search): void {
                $q->where(function ($sub) use ($search): void {
                    $sub->whereRaw('LOWER(title) LIKE ?', ["%{$search}%"])
                        ->orWhereRaw('LOWER(join_code) LIKE ?', ["%{$search}%"]);
                });
            })
            ->latest()
            ->get()
            ->filter(fn (ELearnMeeting $m) => $this->access->canAccessMeeting($user, $m))
            ->map(function (ELearnMeeting $m) use ($user): ELearnMeeting {
                $m->setAttribute('is_host', $m->host_user_id === $user->id || $this->access->canManageELearn($user, $m->school_id));
                return $m;
            })
            ->values();

        return response()->json(['data' => $meetings], 200);
    }

    public function store(Request $request): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);
        if (! $this->access->canCreateSession($user, $school->id)) {
            abort(403, 'You are not authorized to create meeting rooms.');
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'department_id' => ['nullable', 'uuid'],
            'access_mode' => ['nullable', 'string', 'in:independent_open,private_invited,group,multi_group'],
            'delivery_mode' => ['nullable', 'string', 'in:online,in_class'],
            'room_mode' => ['nullable', 'string', 'in:interactive,broadcast'],
            'max_participants' => ['nullable', 'integer', 'min:2', 'max:300'],
            'scheduled_at' => ['nullable', 'date'],
            'whiteboard_id' => ['nullable', 'uuid'],
            'auto_create_whiteboard' => ['nullable', 'boolean'],
            'group_ids' => ['nullable', 'array'],
            'group_ids.*' => ['uuid'],
            'invited_user_ids' => ['nullable', 'array'],
            'invited_user_ids.*' => ['uuid'],
            'invited_emails' => ['nullable', 'array'],
            'invited_emails.*' => ['email'],
        ]);

        $accessMode = $validated['access_mode'] ?? 'independent_open';
        $groupIds = $validated['group_ids'] ?? [];
        if (in_array($accessMode, ['group', 'multi_group'], true) && empty($groupIds)) {
            return response()->json(['message' => 'Select at least one group for a group meeting.'], 422);
        }

        $meeting = DB::transaction(function () use ($validated, $user, $school, $request, $accessMode, $groupIds) {
            $deptId = $this->resolveDepartmentId($request, $school->id);
            $whiteboardId = $validated['whiteboard_id'] ?? null;

            if ($whiteboardId) {
                $validWb = ELearnWhiteboard::withoutGlobalScope('tenant')
                    ->where('school_id', $school->id)
                    ->whereKey($whiteboardId)
                    ->exists();
                if (! $validWb) {
                    abort(403, 'Selected whiteboard does not belong to this school.');
                }
            } elseif (! empty($validated['auto_create_whiteboard'])) {
                $wb = ELearnWhiteboard::create([
                    'school_id' => $school->id,
                    'department_id' => $deptId,
                    'host_user_id' => $user->id,
                    'title' => $validated['title'] . ' — Whiteboard',
                    'access_mode' => $accessMode,
                    'delivery_mode' => $validated['delivery_mode'] ?? 'online',
                    'join_code' => $this->generateUniqueJoinCode('elearn_whiteboards', 'WB'),
                    'max_participants' => $validated['max_participants'] ?? 30,
                    'status' => 'active',
                    'version' => 1,
                ]);
                $this->syncSessionGroupsAndInvites(
                    'whiteboard',
                    $wb->id,
                    $school->id,
                    $groupIds,
                    $validated['invited_user_ids'] ?? [],
                    $validated['invited_emails'] ?? [],
                    $user
                );
                $whiteboardId = $wb->id;
            }

            $meeting = ELearnMeeting::create([
                'school_id' => $school->id,
                'department_id' => $deptId,
                'host_user_id' => $user->id,
                'whiteboard_id' => $whiteboardId,
                'title' => $validated['title'],
                'description' => $validated['description'] ?? null,
                'access_mode' => $accessMode,
                'delivery_mode' => $validated['delivery_mode'] ?? 'online',
                'room_mode' => $validated['room_mode'] ?? 'interactive',
                'join_code' => $this->generateUniqueJoinCode('elearn_meetings', 'MT'),
                'max_participants' => $validated['max_participants'] ?? 25,
                'is_locked' => false,
                'status' => empty($validated['scheduled_at']) ? 'live' : 'scheduled',
                'scheduled_at' => $validated['scheduled_at'] ?? null,
                'started_at' => empty($validated['scheduled_at']) ? now() : null,
            ]);

            $this->syncSessionGroupsAndInvites(
                'meeting',
                $meeting->id,
                $school->id,
                $groupIds,
                $validated['invited_user_ids'] ?? [],
                $validated['invited_emails'] ?? [],
                $user
            );

            return $meeting;
        });

        $meeting->load(['host', 'department', 'whiteboard', 'sessionGroups.group', 'invites.user']);
        $meeting->setAttribute('is_host', true);

        return response()->json(['meeting' => $meeting], 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $meeting = ELearnMeeting::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->with([
                'host',
                'department',
                'whiteboard',
                'sessionGroups.group',
                'invites.user',
                'participants' => fn ($q) => $q->whereNull('left_at')->with('user')->orderBy('joined_at'),
            ])
            ->findOrFail($id);

        if (! $this->access->canAccessMeeting($user, $meeting)) {
            abort(403, 'You do not have access to this meeting room.');
        }

        $meeting->setAttribute('is_host', $meeting->host_user_id === $user->id || $this->access->canManageELearn($user, $meeting->school_id));

        return response()->json([
            'meeting' => $meeting,
            'ice_servers' => config('services.webrtc.ice_servers', []),
        ], 200);
    }

    public function join(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $meeting = ELearnMeeting::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        return $this->performJoin($request, $user, $meeting);
    }

    public function joinByCode(Request $request, string $code): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $meeting = ELearnMeeting::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->whereRaw('UPPER(join_code) = ?', [strtoupper(trim($code))])
            ->firstOrFail();

        return $this->performJoin($request, $user, $meeting);
    }

    public function leave(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $meeting = ELearnMeeting::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        ELearnMeetingParticipant::query()
            ->where('meeting_id', $meeting->id)
            ->where('user_id', $user->id)
            ->update(['left_at' => now(), 'last_seen_at' => now()]);

        $this->dispatchSignal($meeting->id, (string) $user->id, null, 'leave', [
            'user_id' => (string) $user->id,
        ]);

        return response()->json(['message' => 'Left meeting.'], 200);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $meeting = ELearnMeeting::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if ($meeting->host_user_id !== $user->id && ! $this->access->canManageELearn($user, $school->id)) {
            abort(403, 'Only the host or school manager can update this meeting.');
        }

        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'access_mode' => ['sometimes', 'string', 'in:independent_open,private_invited,group,multi_group'],
            'delivery_mode' => ['sometimes', 'string', 'in:online,in_class'],
            'room_mode' => ['sometimes', 'string', 'in:interactive,broadcast'],
            'max_participants' => ['sometimes', 'integer', 'min:2', 'max:300'],
            'is_locked' => ['sometimes', 'boolean'],
            'status' => ['sometimes', 'string', 'in:scheduled,live,ended'],
            'group_ids' => ['sometimes', 'array'],
            'group_ids.*' => ['uuid'],
            'invited_user_ids' => ['sometimes', 'array'],
            'invited_user_ids.*' => ['uuid'],
            'invited_emails' => ['sometimes', 'array'],
            'invited_emails.*' => ['email'],
        ]);

        DB::transaction(function () use ($meeting, $validated, $school, $user): void {
            $meeting->fill(collect($validated)->except(['group_ids', 'invited_user_ids', 'invited_emails'])->toArray());
            if (($validated['status'] ?? null) === 'ended' && ! $meeting->ended_at) {
                $meeting->ended_at = now();
            }
            $meeting->save();

            if (
                array_key_exists('group_ids', $validated)
                || array_key_exists('invited_user_ids', $validated)
                || array_key_exists('invited_emails', $validated)
            ) {
                $this->syncSessionGroupsAndInvites(
                    'meeting',
                    $meeting->id,
                    $school->id,
                    $validated['group_ids'] ?? $meeting->sessionGroups()->pluck('group_id')->all(),
                    $validated['invited_user_ids'] ?? [],
                    $validated['invited_emails'] ?? [],
                    $user
                );
            }
        });

        $meeting->load(['host', 'department', 'whiteboard', 'sessionGroups.group', 'invites.user']);
        return response()->json(['meeting' => $meeting], 200);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $meeting = ELearnMeeting::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if ($meeting->host_user_id !== $user->id && ! $this->access->canManageELearn($user, $school->id)) {
            abort(403, 'Only the host or school manager can delete this meeting.');
        }

        $meeting->delete();

        return response()->json(['message' => 'Meeting deleted.'], 200);
    }

    public function sendSignal(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $meeting = ELearnMeeting::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if (! $this->access->canAccessMeeting($user, $meeting)) {
            abort(403, 'You do not have access to this meeting room.');
        }

        $validated = $request->validate([
            'to_user_id' => ['nullable', 'uuid'],
            'type' => ['required', 'string', 'in:offer,answer,ice,chat,media,hand,spotlight,join,leave'],
            'payload' => ['nullable', 'array'],
        ]);

        // Update participant live state flags if media or hand signal arrives
        $payload = $validated['payload'] ?? [];
        if ($validated['type'] === 'media') {
            ELearnMeetingParticipant::query()
                ->where('meeting_id', $meeting->id)
                ->where('user_id', $user->id)
                ->update([
                    'is_muted' => (bool) ($payload['is_muted'] ?? false),
                    'is_camera_off' => (bool) ($payload['is_camera_off'] ?? false),
                    'last_seen_at' => now(),
                ]);
        } elseif ($validated['type'] === 'hand') {
            ELearnMeetingParticipant::query()
                ->where('meeting_id', $meeting->id)
                ->where('user_id', $user->id)
                ->update([
                    'hand_raised' => (bool) ($payload['hand_raised'] ?? false),
                    'last_seen_at' => now(),
                ]);
        }

        $signal = $this->dispatchSignal(
            $meeting->id,
            (string) $user->id,
            $validated['to_user_id'] ?? null,
            $validated['type'],
            $payload
        );

        return response()->json(['signal' => $signal], 201);
    }

    public function pollSignals(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $meeting = ELearnMeeting::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if (! $this->access->canAccessMeeting($user, $meeting)) {
            abort(403, 'You do not have access to this meeting room.');
        }

        ELearnMeetingParticipant::query()
            ->where('meeting_id', $meeting->id)
            ->where('user_id', $user->id)
            ->whereNull('left_at')
            ->update(['last_seen_at' => now()]);

        // Auto-expire stale ghosts (>45s without heartbeat) except during test setup if recent
        $afterId = max(0, (int) $request->query('after_id', 0));
        $signals = ELearnMeetingSignal::query()
            ->where('meeting_id', $meeting->id)
            ->where('id', '>', $afterId)
            ->where('from_user_id', '!=', $user->id)
            ->where(function ($q) use ($user): void {
                $q->whereNull('to_user_id')
                    ->orWhere('to_user_id', $user->id);
            })
            ->orderBy('id')
            ->limit(100)
            ->get();

        $participants = ELearnMeetingParticipant::query()
            ->where('meeting_id', $meeting->id)
            ->whereNull('left_at')
            ->with('user')
            ->orderBy('joined_at')
            ->get();

        return response()->json([
            'signals' => $signals,
            'participants' => $participants,
            'meeting_status' => $meeting->status,
            'is_locked' => (bool) $meeting->is_locked,
            'room_mode' => $meeting->room_mode,
        ], 200);
    }

    public function hostAction(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $meeting = ELearnMeeting::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if ($meeting->host_user_id !== $user->id && ! $this->access->canManageELearn($user, $school->id)) {
            abort(403, 'Only the host can perform moderation actions.');
        }

        $validated = $request->validate([
            'action' => ['required', 'string', 'in:mute_all,mute_user,kick_user,toggle_lock,end_meeting,toggle_presenter'],
            'target_user_id' => ['nullable', 'uuid'],
        ]);

        $action = $validated['action'];
        $targetId = $validated['target_user_id'] ?? null;

        if ($action === 'toggle_lock') {
            $meeting->is_locked = ! $meeting->is_locked;
            $meeting->save();
            $this->dispatchSignal($meeting->id, (string) $user->id, null, 'media', ['room_locked' => $meeting->is_locked]);
        } elseif ($action === 'end_meeting') {
            $meeting->status = 'ended';
            $meeting->ended_at = now();
            $meeting->save();
            ELearnMeetingParticipant::query()->where('meeting_id', $meeting->id)->whereNull('left_at')->update(['left_at' => now()]);
            $this->dispatchSignal($meeting->id, (string) $user->id, null, 'leave', ['room_ended' => true]);
        } elseif ($action === 'mute_all') {
            ELearnMeetingParticipant::query()
                ->where('meeting_id', $meeting->id)
                ->where('user_id', '!=', $user->id)
                ->update(['is_muted' => true]);
            $this->dispatchSignal($meeting->id, (string) $user->id, null, 'mute', ['mute_all' => true]);
        } elseif ($action === 'mute_user' && $targetId) {
            ELearnMeetingParticipant::query()
                ->where('meeting_id', $meeting->id)
                ->where('user_id', $targetId)
                ->update(['is_muted' => true]);
            $this->dispatchSignal($meeting->id, (string) $user->id, $targetId, 'mute', ['muted' => true]);
        } elseif ($action === 'kick_user' && $targetId) {
            ELearnMeetingParticipant::query()
                ->where('meeting_id', $meeting->id)
                ->where('user_id', $targetId)
                ->update(['left_at' => now()]);
            $this->dispatchSignal($meeting->id, (string) $user->id, $targetId, 'kick', ['kicked' => true]);
        } elseif ($action === 'toggle_presenter' && $targetId) {
            $participant = ELearnMeetingParticipant::query()
                ->where('meeting_id', $meeting->id)
                ->where('user_id', $targetId)
                ->first();
            if ($participant) {
                $participant->role = $participant->role === 'presenter' ? 'participant' : 'presenter';
                $participant->save();
                $this->dispatchSignal($meeting->id, (string) $user->id, $targetId, 'media', ['role' => $participant->role]);
            }
        }

        $freshMeeting = $meeting->fresh([
            'host',
            'department',
            'whiteboard',
            'sessionGroups.group',
            'invites.user',
            'participants' => fn ($q) => $q->whereNull('left_at')->with('user')->orderBy('joined_at'),
        ]);
        if ($freshMeeting) {
            $freshMeeting->setAttribute(
                'is_host',
                $freshMeeting->host_user_id === $user->id || $this->access->canManageELearn($user, $freshMeeting->school_id)
            );
        }

        return response()->json(['meeting' => $freshMeeting], 200);
    }

    private function performJoin(Request $request, $user, ELearnMeeting $meeting): JsonResponse
    {
        if (! $this->access->canAccessMeeting($user, $meeting)) {
            abort(403, 'You are not invited or enrolled in this meeting.');
        }

        if ($meeting->status === 'ended') {
            return response()->json(['message' => 'This meeting has already ended.'], 422);
        }

        $isHost = $meeting->host_user_id === $user->id || $this->access->canManageELearn($user, $meeting->school_id);
        if ($meeting->is_locked && ! $isHost) {
            return response()->json(['message' => 'This meeting is locked by the host.'], 423);
        }

        $activeCount = ELearnMeetingParticipant::query()
            ->where('meeting_id', $meeting->id)
            ->whereNull('left_at')
            ->count();

        $existing = ELearnMeetingParticipant::query()
            ->where('meeting_id', $meeting->id)
            ->where('user_id', $user->id)
            ->first();

        if ((! $existing || $existing->left_at !== null) && ! $isHost && $activeCount >= $meeting->max_participants) {
            return response()->json(['message' => 'Meeting room is at full capacity.'], 422);
        }

        $participant = ELearnMeetingParticipant::updateOrCreate(
            ['meeting_id' => $meeting->id, 'user_id' => $user->id],
            [
                'role' => $isHost ? 'host' : 'participant',
                'is_muted' => (bool) $request->input('is_muted', $meeting->room_mode === 'broadcast' && ! $isHost),
                'is_camera_off' => (bool) $request->input('is_camera_off', $meeting->room_mode === 'broadcast' && ! $isHost),
                'hand_raised' => false,
                'joined_at' => now(),
                'last_seen_at' => now(),
                'left_at' => null,
            ]
        );

        if ($meeting->status === 'scheduled') {
            $meeting->status = 'live';
            $meeting->started_at = $meeting->started_at ?? now();
            $meeting->save();
        }

        $this->dispatchSignal($meeting->id, (string) $user->id, null, 'join', [
            'user_id' => (string) $user->id,
            'name' => trim(($user->firstname ?? '') . ' ' . ($user->lastname ?? '')) ?: ($user->email ?? 'Participant'),
            'role' => $participant->role,
        ]);

        $participants = ELearnMeetingParticipant::query()
            ->where('meeting_id', $meeting->id)
            ->whereNull('left_at')
            ->with('user')
            ->orderBy('joined_at')
            ->get();

        return response()->json([
            'meeting' => $meeting->fresh(['host', 'whiteboard', 'sessionGroups.group']),
            'participant' => $participant->load('user'),
            'participants' => $participants,
            'ice_servers' => config('services.webrtc.ice_servers', []),
        ], 200);
    }

    private function dispatchSignal(
        string $meetingId,
        string $fromUserId,
        ?string $toUserId,
        string $type,
        array $payload
    ): ELearnMeetingSignal {
        // Lightweight housekeeping: delete signals older than 5 minutes
        ELearnMeetingSignal::query()
            ->where('meeting_id', $meetingId)
            ->where('created_at', '<', now()->subMinutes(5))
            ->delete();

        $signal = ELearnMeetingSignal::create([
            'meeting_id' => $meetingId,
            'from_user_id' => $fromUserId,
            'to_user_id' => $toUserId,
            'type' => $type,
            'payload_json' => $payload,
            'created_at' => now(),
        ]);

        try {
            broadcast(new MeetingSignalBroadcast(
                $meetingId,
                $signal->id,
                $fromUserId,
                $toUserId,
                $type,
                $payload
            ))->toOthers();
        } catch (\Throwable) {
            // Best-effort realtime broadcast; REST polling remains ready.
        }

        return $signal;
    }
}
