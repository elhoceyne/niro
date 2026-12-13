<?php

namespace App\Http\Controllers\Api\AiAgent;

use App\Http\Controllers\Controller;
use App\Http\Requests\AiAgent\ToggleKillSwitchRequest;
use App\Http\Requests\AiAgent\ToggleUserKillSwitchRequest;
use App\Models\School;
use App\Models\User;
use App\Services\AiAgent\AiKillSwitchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AiKillSwitchController extends Controller
{
    public function __construct(
        private readonly AiKillSwitchService $killSwitch,
    ) {}

    public function status(Request $request): JsonResponse
    {
        $user = $request->user();
        $schoolId = $request->query('school_id');
        $school = null;

        if (is_string($schoolId) && $schoolId !== '') {
            $school = School::findOrFail($schoolId);
            $this->authorizeSchoolAccess($user, $school);
        } elseif ($user->role !== 'admin') {
            abort(403, 'A school_id is required unless you are a platform administrator.');
        }

        return response()->json($this->killSwitch->getDashboardStatus($school), 200);
    }

    public function toggleGlobal(ToggleKillSwitchRequest $request): JsonResponse
    {
        $user = $request->user();
        if (! $user instanceof User || $user->role !== 'admin') {
            abort(403, 'Only platform administrators can toggle the global AI kill switch.');
        }

        $validated = $request->validated();
        $expiresAt = isset($validated['duration_minutes'])
            ? now()->addMinutes((int) $validated['duration_minutes'])
            : null;

        $global = $this->killSwitch->setGlobalKillSwitch(
            (bool) $validated['killed'],
            $validated['reason'] ?? null,
            (string) $user->id,
            $expiresAt,
        );

        return response()->json([
            'global' => $global,
            'message' => $global['killed']
                ? 'Global AI kill switch activated across all schools.'
                : 'Global AI kill switch lifted.',
        ], 200);
    }

    public function toggleSchool(ToggleKillSwitchRequest $request, string $schoolId): JsonResponse
    {
        $school = School::findOrFail($schoolId);
        $user = $request->user();
        $this->authorizeSchoolManagement($user, $school);

        $validated = $request->validated();
        $expiresAt = isset($validated['duration_minutes'])
            ? now()->addMinutes((int) $validated['duration_minutes'])
            : null;

        $schoolStatus = $this->killSwitch->setSchoolKillSwitch(
            $school,
            (bool) $validated['killed'],
            $validated['reason'] ?? null,
            (string) $user->id,
            $expiresAt,
        );

        return response()->json([
            'school' => $schoolStatus,
            'message' => $schoolStatus['killed']
                ? "AI assistant killed for {$school->name}."
                : "AI assistant resumed for {$school->name}.",
        ], 200);
    }

    public function toggleUser(ToggleUserKillSwitchRequest $request, string $schoolId): JsonResponse
    {
        $school = School::findOrFail($schoolId);
        $user = $request->user();
        $this->authorizeSchoolManagement($user, $school);

        $validated = $request->validated();
        $isGlobal = (bool) ($validated['global'] ?? false);

        if ($isGlobal && $user->role !== 'admin') {
            abort(403, 'Only platform administrators can place a global user AI kill switch.');
        }

        $expiresAt = isset($validated['duration_minutes'])
            ? now()->addMinutes((int) $validated['duration_minutes'])
            : null;

        $record = $this->killSwitch->setUserKillSwitch(
            $validated['target_id'],
            (bool) $validated['killed'],
            $isGlobal ? null : $school->id,
            $validated['reason'] ?? null,
            (string) $user->id,
            $expiresAt,
        );

        return response()->json([
            'switch' => $record,
            'message' => (bool) $validated['killed']
                ? 'User AI access blocked immediately.'
                : 'User AI block removed.',
        ], 200);
    }

    public function destroySwitch(Request $request, string $schoolId, string $switchId): JsonResponse
    {
        $school = School::findOrFail($schoolId);
        $user = $request->user();
        $this->authorizeSchoolManagement($user, $school);

        $scopeSchoolId = $user->role === 'admin' ? null : $school->id;
        $deleted = $this->killSwitch->removeSwitch($switchId, $scopeSchoolId);

        if (! $deleted) {
            return response()->json(['message' => 'Kill switch record not found.'], 404);
        }

        return response()->json(['message' => 'Kill switch lifted.'], 200);
    }

    private function authorizeSchoolAccess(?User $user, School $school): void
    {
        if (! $user instanceof User) {
            abort(401, 'Unauthenticated.');
        }

        if ($user->role === 'admin' || $school->owner_id === $user->id) {
            return;
        }

        $isMember = $school->members()->where('users.id', $user->id)->exists();
        if (! $isMember) {
            abort(403, 'You do not have access to this school.');
        }
    }

    private function authorizeSchoolManagement(?User $user, School $school): void
    {
        if (! $user instanceof User) {
            abort(401, 'Unauthenticated.');
        }

        if ($user->role === 'admin' || $school->owner_id === $user->id) {
            return;
        }

        $canManage = $school->members()
            ->where('users.id', $user->id)
            ->whereIn('school_user.role', ['owner', 'admin'])
            ->exists();

        if (! $canManage) {
            abort(403, 'You are not authorized to manage AI kill switches for this school.');
        }
    }
}
