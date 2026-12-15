<?php

namespace App\Http\Controllers\Api\ELearn;

use App\Events\ELearn\WhiteboardElementsUpdated;
use App\Http\Controllers\Api\ELearn\Concerns\ResolvesELearnContext;
use App\Http\Controllers\Controller;
use App\Models\ELearnWhiteboard;
use App\Models\ELearnWhiteboardElement;
use App\Services\ELearn\ELearnAccessService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class WhiteboardController extends Controller
{
    use ResolvesELearnContext;

    private const CURSOR_PALETTE = [
        '#2563eb', '#dc2626', '#059669', '#d97706',
        '#7c3aed', '#0891b2', '#db2777', '#4f46e5',
    ];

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

        $boards = ELearnWhiteboard::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->with(['host', 'department', 'sessionGroups.group', 'invites.user'])
            ->withCount(['elements as elements_count' => fn ($q) => $q->where('is_deleted', false)])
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
            ->filter(fn (ELearnWhiteboard $b) => $this->access->canAccessWhiteboard($user, $b))
            ->map(function (ELearnWhiteboard $b) use ($user): ELearnWhiteboard {
                $b->setAttribute('can_edit', $this->access->canEditWhiteboard($user, $b));
                $b->setAttribute('active_cursors', count($this->getActiveCursors($b->id)));
                return $b;
            })
            ->values();

        return response()->json(['data' => $boards], 200);
    }

    public function store(Request $request): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);
        if (! $this->access->canCreateSession($user, $school->id)) {
            abort(403, 'You are not authorized to create whiteboard sessions.');
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'department_id' => ['nullable', 'uuid'],
            'access_mode' => ['nullable', 'string', 'in:independent_open,private_invited,group,multi_group'],
            'delivery_mode' => ['nullable', 'string', 'in:online,in_class'],
            'max_participants' => ['nullable', 'integer', 'min:1', 'max:500'],
            'is_locked' => ['nullable', 'boolean'],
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
            return response()->json(['message' => 'Select at least one group for a group whiteboard session.'], 422);
        }

        $board = DB::transaction(function () use ($validated, $user, $school, $request, $accessMode, $groupIds) {
            $board = ELearnWhiteboard::create([
                'school_id' => $school->id,
                'department_id' => $this->resolveDepartmentId($request, $school->id),
                'host_user_id' => $user->id,
                'title' => $validated['title'],
                'description' => $validated['description'] ?? null,
                'access_mode' => $accessMode,
                'delivery_mode' => $validated['delivery_mode'] ?? 'online',
                'join_code' => $this->generateUniqueJoinCode('elearn_whiteboards', 'WB'),
                'max_participants' => $validated['max_participants'] ?? 30,
                'is_locked' => (bool) ($validated['is_locked'] ?? false),
                'status' => 'active',
                'version' => 1,
            ]);

            $this->syncSessionGroupsAndInvites(
                'whiteboard',
                $board->id,
                $school->id,
                $groupIds,
                $validated['invited_user_ids'] ?? [],
                $validated['invited_emails'] ?? [],
                $user
            );

            return $board;
        });

        $board->load(['host', 'department', 'sessionGroups.group', 'invites.user']);
        $board->setAttribute('can_edit', true);

        return response()->json(['whiteboard' => $board], 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $board = ELearnWhiteboard::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->with([
                'host',
                'department',
                'sessionGroups.group',
                'invites.user',
                'elements' => fn ($q) => $q->where('is_deleted', false)->orderBy('z_index')->orderBy('created_at'),
            ])
            ->findOrFail($id);

        if (! $this->access->canAccessWhiteboard($user, $board)) {
            abort(403, 'You do not have access to this whiteboard.');
        }

        $this->touchParticipantCursor($board, $user, null, null, null);

        $board->setAttribute('can_edit', $this->access->canEditWhiteboard($user, $board));
        $board->setAttribute('is_host', $board->host_user_id === $user->id || $this->access->canManageELearn($user, $board->school_id));

        return response()->json([
            'whiteboard' => $board,
            'cursors' => $this->getActiveCursors($board->id),
        ], 200);
    }

    public function joinByCode(Request $request, string $code): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $board = ELearnWhiteboard::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->whereRaw('UPPER(join_code) = ?', [strtoupper(trim($code))])
            ->firstOrFail();

        if (! $this->access->canAccessWhiteboard($user, $board)) {
            abort(403, 'You are not invited or enrolled in this whiteboard session.');
        }

        $cursors = $this->getActiveCursors($board->id);
        $alreadyJoined = collect($cursors)->contains(fn ($c) => ($c['user_id'] ?? '') === (string) $user->id);
        if (
            $board->max_participants
            && ! $alreadyJoined
            && $board->host_user_id !== $user->id
            && ! $this->access->canManageELearn($user, $board->school_id)
            && count($cursors) >= $board->max_participants
        ) {
            return response()->json(['message' => 'This whiteboard session has reached its participant limit.'], 422);
        }

        $this->touchParticipantCursor($board, $user, null, null, null);

        return response()->json([
            'whiteboard_id' => $board->id,
            'join_code' => $board->join_code,
        ], 200);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $board = ELearnWhiteboard::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if ($board->host_user_id !== $user->id && ! $this->access->canManageELearn($user, $school->id)) {
            abort(403, 'Only the host or school manager can update whiteboard settings.');
        }

        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'access_mode' => ['sometimes', 'string', 'in:independent_open,private_invited,group,multi_group'],
            'delivery_mode' => ['sometimes', 'string', 'in:online,in_class'],
            'max_participants' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:500'],
            'is_locked' => ['sometimes', 'boolean'],
            'status' => ['sometimes', 'string', 'in:active,ended,archived'],
            'group_ids' => ['sometimes', 'array'],
            'group_ids.*' => ['uuid'],
            'invited_user_ids' => ['sometimes', 'array'],
            'invited_user_ids.*' => ['uuid'],
            'invited_emails' => ['sometimes', 'array'],
            'invited_emails.*' => ['email'],
        ]);

        DB::transaction(function () use ($board, $validated, $school, $user): void {
            $board->fill(collect($validated)->except(['group_ids', 'invited_user_ids', 'invited_emails'])->toArray());
            $board->version = ((int) $board->version) + 1;
            $board->save();

            if (
                array_key_exists('group_ids', $validated)
                || array_key_exists('invited_user_ids', $validated)
                || array_key_exists('invited_emails', $validated)
            ) {
                $this->syncSessionGroupsAndInvites(
                    'whiteboard',
                    $board->id,
                    $school->id,
                    $validated['group_ids'] ?? $board->sessionGroups()->pluck('group_id')->all(),
                    $validated['invited_user_ids'] ?? [],
                    $validated['invited_emails'] ?? [],
                    $user
                );
            }
        });

        $board->load(['host', 'department', 'sessionGroups.group', 'invites.user']);
        $board->setAttribute('can_edit', $this->access->canEditWhiteboard($user, $board));

        return response()->json(['whiteboard' => $board], 200);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $board = ELearnWhiteboard::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if ($board->host_user_id !== $user->id && ! $this->access->canManageELearn($user, $school->id)) {
            abort(403, 'Only the host or school manager can delete this whiteboard.');
        }

        $board->delete();

        return response()->json(['message' => 'Whiteboard deleted.'], 200);
    }

    public function syncElements(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $board = ELearnWhiteboard::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if (! $this->access->canEditWhiteboard($user, $board)) {
            abort(403, 'This whiteboard is locked or read-only for your account.');
        }

        $validated = $request->validate([
            'upserts' => ['nullable', 'array', 'max:200'],
            'upserts.*.id' => ['required', 'uuid'],
            'upserts.*.type' => ['required', 'string', 'max:32'],
            'upserts.*.x' => ['required', 'numeric'],
            'upserts.*.y' => ['required', 'numeric'],
            'upserts.*.width' => ['nullable', 'numeric'],
            'upserts.*.height' => ['nullable', 'numeric'],
            'upserts.*.rotation' => ['nullable', 'numeric'],
            'upserts.*.z_index' => ['nullable', 'integer'],
            'upserts.*.props_json' => ['nullable', 'array'],
            'deleted_ids' => ['nullable', 'array', 'max:200'],
            'deleted_ids.*' => ['uuid'],
            'clear_all' => ['nullable', 'boolean'],
        ]);

        $upserts = $validated['upserts'] ?? [];
        $deletedIds = $validated['deleted_ids'] ?? [];
        $clearAll = (bool) ($validated['clear_all'] ?? false);

        if ($clearAll && $board->host_user_id !== $user->id && ! $this->access->canManageELearn($user, $school->id)) {
            abort(403, 'Only the whiteboard host can clear all elements.');
        }

        $result = DB::transaction(function () use ($board, $user, $upserts, $deletedIds, $clearAll): array {
            $lockedBoard = ELearnWhiteboard::withoutGlobalScope('tenant')->whereKey($board->id)->lockForUpdate()->firstOrFail();
            $nextVersion = ((int) $lockedBoard->version) + 1;

            if ($clearAll) {
                $cleared = ELearnWhiteboardElement::query()
                    ->where('whiteboard_id', $lockedBoard->id)
                    ->where('is_deleted', false)
                    ->pluck('id')
                    ->all();

                ELearnWhiteboardElement::query()
                    ->where('whiteboard_id', $lockedBoard->id)
                    ->where('is_deleted', false)
                    ->update(['is_deleted' => true, 'version' => $nextVersion]);

                $deletedIds = array_values(array_unique(array_merge($deletedIds, $cleared)));
            }

            if (! empty($deletedIds)) {
                ELearnWhiteboardElement::query()
                    ->where('whiteboard_id', $lockedBoard->id)
                    ->whereIn('id', $deletedIds)
                    ->update(['is_deleted' => true, 'version' => $nextVersion]);
            }

            $savedModels = [];
            foreach ($upserts as $raw) {
                $el = ELearnWhiteboardElement::updateOrCreate(
                    [
                        'id' => $raw['id'],
                        'whiteboard_id' => $lockedBoard->id,
                    ],
                    [
                        'created_by_user_id' => $user->id,
                        'type' => $raw['type'],
                        'x' => (float) $raw['x'],
                        'y' => (float) $raw['y'],
                        'width' => (float) ($raw['width'] ?? 0),
                        'height' => (float) ($raw['height'] ?? 0),
                        'rotation' => (float) ($raw['rotation'] ?? 0),
                        'z_index' => (int) ($raw['z_index'] ?? 0),
                        'props_json' => $raw['props_json'] ?? [],
                        'version' => $nextVersion,
                        'is_deleted' => false,
                    ]
                );
                $savedModels[] = $el->toArray();
            }

            $lockedBoard->version = $nextVersion;
            $lockedBoard->save();

            return [
                'version' => $nextVersion,
                'upserted' => $savedModels,
                'deleted_ids' => array_values($deletedIds),
            ];
        });

        try {
            broadcast(new WhiteboardElementsUpdated(
                $board->id,
                $result['version'],
                $result['upserted'],
                $result['deleted_ids'],
                (string) $user->id
            ))->toOthers();
        } catch (\Throwable) {
            // Best-effort realtime broadcast; clients also receive version & fallback sync cleanly.
        }

        return response()->json($result, 200);
    }

    public function pollSync(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $board = ELearnWhiteboard::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if (! $this->access->canAccessWhiteboard($user, $board)) {
            abort(403, 'You do not have access to this whiteboard.');
        }

        $sinceVersion = max(0, (int) $request->query('since_version', 0));
        $delta = [];
        if ($board->version > $sinceVersion) {
            $delta = ELearnWhiteboardElement::query()
                ->where('whiteboard_id', $board->id)
                ->where('version', '>', $sinceVersion)
                ->orderBy('z_index')
                ->orderBy('created_at')
                ->get()
                ->toArray();
        }

        return response()->json([
            'version' => (int) $board->version,
            'is_locked' => (bool) $board->is_locked,
            'status' => $board->status,
            'can_edit' => $this->access->canEditWhiteboard($user, $board),
            'changes' => $delta,
            'cursors' => $this->getActiveCursors($board->id),
        ], 200);
    }

    public function updateCursor(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $board = ELearnWhiteboard::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if (! $this->access->canAccessWhiteboard($user, $board)) {
            abort(403, 'You do not have access to this whiteboard.');
        }

        $validated = $request->validate([
            'x' => ['nullable', 'numeric'],
            'y' => ['nullable', 'numeric'],
            'tool' => ['nullable', 'string', 'max:32'],
        ]);

        $this->touchParticipantCursor(
            $board,
            $user,
            $validated['x'] ?? null,
            $validated['y'] ?? null,
            $validated['tool'] ?? null
        );

        return response()->json([
            'cursors' => $this->getActiveCursors($board->id),
        ], 200);
    }

    public function uploadAsset(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $board = ELearnWhiteboard::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if (! $this->access->canEditWhiteboard($user, $board)) {
            abort(403, 'You do not have permission to upload assets to this whiteboard.');
        }

        $request->validate([
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,gif,svg', 'max:10240'],
        ]);

        $file = $request->file('file');
        $path = $file->store("elearn/whiteboards/{$board->id}", 'public');

        return response()->json([
            'url' => '/storage/' . ltrim($path, '/'),
            'path' => $path,
        ], 201);
    }

    private function touchParticipantCursor(
        ELearnWhiteboard $board,
        $user,
        ?float $x,
        ?float $y,
        ?string $tool
    ): void {
        $cacheKey = "elearn:wb:{$board->id}:cursors";
        $cursors = Cache::get($cacheKey, []);
        $now = now()->timestamp;

        // Prune stale cursors (>15 seconds inactive)
        $cursors = array_filter($cursors, fn ($c) => ($now - (int) ($c['updated_at'] ?? 0)) <= 15);

        $uid = (string) $user->id;
        $colorIdx = abs(crc32($uid)) % count(self::CURSOR_PALETTE);
        $cursors[$uid] = [
            'user_id' => $uid,
            'name' => trim(($user->firstname ?? '') . ' ' . ($user->lastname ?? '')) ?: ($user->email ?? 'Participant'),
            'role' => $user->role,
            'x' => $x ?? ($cursors[$uid]['x'] ?? 0),
            'y' => $y ?? ($cursors[$uid]['y'] ?? 0),
            'tool' => $tool ?? ($cursors[$uid]['tool'] ?? 'select'),
            'color' => self::CURSOR_PALETTE[$colorIdx],
            'updated_at' => $now,
        ];

        Cache::put($cacheKey, $cursors, now()->addSeconds(20));
    }

    private function getActiveCursors(string $boardId): array
    {
        $cursors = Cache::get("elearn:wb:{$boardId}:cursors", []);
        $now = now()->timestamp;
        return array_values(array_filter(
            $cursors,
            fn ($c) => ($now - (int) ($c['updated_at'] ?? 0)) <= 15
        ));
    }
}
