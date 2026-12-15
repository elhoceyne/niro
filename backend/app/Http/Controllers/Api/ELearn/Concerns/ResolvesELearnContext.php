<?php

namespace App\Http\Controllers\Api\ELearn\Concerns;

use App\Models\ELearnSessionGroup;
use App\Models\ELearnSessionInvite;
use App\Models\School;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

trait ResolvesELearnContext
{
    protected function resolveELearnSchool(Request $request): School
    {
        $tenant = app(TenantContext::class);
        if ($tenant->hasSchool() && $tenant->school()) {
            return $tenant->school();
        }

        $user = auth('api')->user() ?? $request->user();
        $schoolId = trim((string) (
            $request->header('X-School-Id', '')
            ?: $request->input('school_id', '')
            ?: $request->query('school_id', '')
            ?: ($user?->school_id ?? '')
        ));

        if ($schoolId === '') {
            abort(422, 'A school context is required for E-Learn operations.');
        }

        $school = School::query()->findOrFail($schoolId);
        if ($user && $user->role !== 'admin' && ! $user->belongsToSchool($school->id)) {
            abort(403, 'You do not have access to this school.');
        }

        return $school;
    }

    protected function resolveDepartmentId(Request $request, string $schoolId): ?string
    {
        $tenant = app(TenantContext::class);
        $deptId = $request->input('department_id') ?: $request->query('department_id') ?: $tenant->departmentId();
        return $deptId ? (string) $deptId : null;
    }

    protected function generateUniqueJoinCode(string $table, string $prefix = ''): string
    {
        do {
            $code = strtoupper($prefix . Str::random(8 - strlen($prefix)));
        } while (\Illuminate\Support\Facades\DB::table($table)->where('join_code', $code)->exists());

        return $code;
    }

    protected function syncSessionGroupsAndInvites(
        string $sessionType,
        string $sessionId,
        string $schoolId,
        array $groupIds,
        array $invitedUserIds,
        array $invitedEmails,
        User $actor
    ): void {
        ELearnSessionGroup::query()
            ->where('session_type', $sessionType)
            ->where('session_id', $sessionId)
            ->delete();

        $validGroupIds = collect($groupIds)
            ->filter()
            ->unique()
            ->values();

        if ($validGroupIds->isNotEmpty()) {
            $schoolGroups = \App\Models\Group::withoutGlobalScope('tenant')
                ->where('school_id', $schoolId)
                ->whereIn('id', $validGroupIds->all())
                ->pluck('id');

            foreach ($schoolGroups as $gid) {
                ELearnSessionGroup::create([
                    'session_type' => $sessionType,
                    'session_id' => $sessionId,
                    'group_id' => $gid,
                ]);
            }
        }

        ELearnSessionInvite::query()
            ->where('session_type', $sessionType)
            ->where('session_id', $sessionId)
            ->delete();

        $userIds = collect($invitedUserIds)->filter()->unique()->values();
        if ($userIds->isNotEmpty()) {
            $users = User::query()->whereIn('id', $userIds->all())->get();
            foreach ($users as $invitedUser) {
                if ($invitedUser->role !== 'admin' && ! $invitedUser->belongsToSchool($schoolId)) {
                    continue;
                }
                ELearnSessionInvite::create([
                    'session_type' => $sessionType,
                    'session_id' => $sessionId,
                    'user_id' => $invitedUser->id,
                    'email' => $invitedUser->email,
                    'role' => 'editor',
                    'invited_by_user_id' => $actor->id,
                ]);
            }
        }

        $emails = collect($invitedEmails)
            ->map(fn ($e) => strtolower(trim((string) $e)))
            ->filter(fn ($e) => $e !== '' && filter_var($e, FILTER_VALIDATE_EMAIL))
            ->unique()
            ->values();

        foreach ($emails as $email) {
            $already = ELearnSessionInvite::query()
                ->where('session_type', $sessionType)
                ->where('session_id', $sessionId)
                ->whereRaw('LOWER(email) = ?', [$email])
                ->exists();
            if ($already) {
                continue;
            }
            $matchedUser = User::query()->whereRaw('LOWER(email) = ?', [$email])->first();
            ELearnSessionInvite::create([
                'session_type' => $sessionType,
                'session_id' => $sessionId,
                'user_id' => $matchedUser?->belongsToSchool($schoolId) ? $matchedUser->id : null,
                'email' => $email,
                'role' => 'editor',
                'invited_by_user_id' => $actor->id,
            ]);
        }
    }
}
