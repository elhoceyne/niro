<?php

namespace App\Services\ELearn;

use App\Models\ELearnCourse;
use App\Models\ELearnMeeting;
use App\Models\ELearnSessionGroup;
use App\Models\ELearnSessionInvite;
use App\Models\ELearnWhiteboard;
use App\Models\School;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class ELearnAccessService
{
    public function canManageELearn(User $user, string $schoolId): bool
    {
        if (in_array($user->role, ['admin', 'owner'], true)) {
            return $user->role === 'admin' || $user->belongsToSchool($schoolId);
        }

        if (! $user->belongsToSchool($schoolId)) {
            return false;
        }

        if (School::query()->whereKey($schoolId)->where('owner_id', $user->id)->exists()) {
            return true;
        }

        $isSchoolAdmin = DB::table('school_user')
            ->where('school_id', $schoolId)
            ->where('user_id', $user->id)
            ->whereIn('role', ['owner', 'admin'])
            ->exists();

        if ($isSchoolAdmin) {
            return true;
        }

        if ($user->role === 'employee') {
            return $user->permissions()
                ->whereIn('name', ['elearn', 'elearn-management', '*'])
                ->exists();
        }

        return false;
    }

    public function canCreateSession(User $user, string $schoolId): bool
    {
        if ($this->canManageELearn($user, $schoolId)) {
            return true;
        }

        return $user->role === 'teacher' && $user->belongsToSchool($schoolId);
    }

    public function canAccessWhiteboard(User $user, ELearnWhiteboard $board): bool
    {
        if (! $this->belongsToSchoolOrAdmin($user, $board->school_id)) {
            return false;
        }

        if ($board->host_user_id === $user->id || $this->canManageELearn($user, $board->school_id)) {
            return true;
        }

        return $this->checkSessionAccess(
            'whiteboard',
            $board->id,
            $board->access_mode,
            $board->school_id,
            $user
        );
    }

    public function canEditWhiteboard(User $user, ELearnWhiteboard $board): bool
    {
        if (! $this->canAccessWhiteboard($user, $board)) {
            return false;
        }

        if ($board->host_user_id === $user->id || $this->canManageELearn($user, $board->school_id)) {
            return true;
        }

        if ($board->is_locked) {
            return false;
        }

        if ($board->access_mode === 'private_invited') {
            $invite = ELearnSessionInvite::query()
                ->where('session_type', 'whiteboard')
                ->where('session_id', $board->id)
                ->where(function ($q) use ($user): void {
                    $q->where('user_id', $user->id)
                        ->orWhereRaw('LOWER(email) = ?', [strtolower((string) $user->email)]);
                })
                ->first();

            if ($invite && $invite->role === 'viewer') {
                return false;
            }
        }

        return true;
    }

    public function canAccessMeeting(User $user, ELearnMeeting $meeting): bool
    {
        if (! $this->belongsToSchoolOrAdmin($user, $meeting->school_id)) {
            return false;
        }

        if ($meeting->host_user_id === $user->id || $this->canManageELearn($user, $meeting->school_id)) {
            return true;
        }

        return $this->checkSessionAccess(
            'meeting',
            $meeting->id,
            $meeting->access_mode,
            $meeting->school_id,
            $user
        );
    }

    public function canEditCourse(User $user, ELearnCourse $course): bool
    {
        if ($this->canManageELearn($user, $course->school_id)) {
            return true;
        }

        if ($course->created_by_user_id === $user->id) {
            return true;
        }

        if ($user->role === 'teacher' && $user->teacher) {
            return $course->courseTeachers()
                ->where('teacher_id', $user->teacher->id)
                ->exists();
        }

        return false;
    }

    public function userGroupIds(User $user, string $schoolId): array
    {
        $groupIds = [];

        if ($user->role === 'teacher' && $user->teacher) {
            $groupIds = array_merge(
                $groupIds,
                DB::table('groups')
                    ->where('school_id', $schoolId)
                    ->where('teacher_id', $user->teacher->id)
                    ->pluck('id')
                    ->all()
            );
        }

        if ($user->student) {
            $groupIds = array_merge(
                $groupIds,
                DB::table('group_student')
                    ->join('groups', 'groups.id', '=', 'group_student.group_id')
                    ->where('groups.school_id', $schoolId)
                    ->where('group_student.student_id', $user->student->id)
                    ->pluck('groups.id')
                    ->all()
            );
        }

        if (in_array($user->role, ['parent', 'supervisor'], true)) {
            $childStudentIds = DB::table('students')
                ->where('supervisor_id', $user->id)
                ->pluck('id')
                ->all();
            if (! empty($childStudentIds)) {
                $groupIds = array_merge(
                    $groupIds,
                    DB::table('group_student')
                        ->join('groups', 'groups.id', '=', 'group_student.group_id')
                        ->where('groups.school_id', $schoolId)
                        ->whereIn('group_student.student_id', $childStudentIds)
                        ->pluck('groups.id')
                        ->all()
                );
            }
        }

        return array_values(array_unique($groupIds));
    }

    private function checkSessionAccess(
        string $sessionType,
        string $sessionId,
        string $accessMode,
        string $schoolId,
        User $user
    ): bool {
        if ($accessMode === 'independent_open') {
            return true;
        }

        if ($accessMode === 'private_invited') {
            return ELearnSessionInvite::query()
                ->where('session_type', $sessionType)
                ->where('session_id', $sessionId)
                ->where(function ($q) use ($user): void {
                    $q->where('user_id', $user->id)
                        ->orWhereRaw('LOWER(email) = ?', [strtolower((string) $user->email)]);
                })
                ->exists();
        }

        if (in_array($accessMode, ['group', 'multi_group'], true)) {
            $sessionGroupIds = ELearnSessionGroup::query()
                ->where('session_type', $sessionType)
                ->where('session_id', $sessionId)
                ->pluck('group_id')
                ->all();

            if (empty($sessionGroupIds)) {
                return false;
            }

            $myGroupIds = $this->userGroupIds($user, $schoolId);
            return ! empty(array_intersect($sessionGroupIds, $myGroupIds));
        }

        return false;
    }

    private function belongsToSchoolOrAdmin(User $user, string $schoolId): bool
    {
        if ($user->role === 'admin') {
            return true;
        }

        return $user->belongsToSchool($schoolId);
    }
}
