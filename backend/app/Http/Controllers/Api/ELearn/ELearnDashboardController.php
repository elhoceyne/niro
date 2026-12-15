<?php

namespace App\Http\Controllers\Api\ELearn;

use App\Http\Controllers\Api\ELearn\Concerns\ResolvesELearnContext;
use App\Http\Controllers\Controller;
use App\Models\ELearnCourse;
use App\Models\ELearnCourseEnrollment;
use App\Models\ELearnMeeting;
use App\Models\ELearnWhiteboard;
use App\Services\ELearn\ELearnAccessService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ELearnDashboardController extends Controller
{
    use ResolvesELearnContext;

    public function __construct(
        protected ELearnAccessService $access
    ) {
    }

    public function overview(Request $request): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);
        $canManage = $this->access->canManageELearn($user, $school->id);
        $canCreate = $this->access->canCreateSession($user, $school->id);

        $coursesQuery = ELearnCourse::withoutGlobalScope('tenant')
            ->where('school_id', $school->id);
        if (! $canManage && $user->role !== 'teacher') {
            $coursesQuery->where('status', 'published');
        }

        $totalCourses = (clone $coursesQuery)->count();
        $publishedCourses = ELearnCourse::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->where('status', 'published')
            ->count();

        $enrollmentsCount = ELearnCourseEnrollment::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->where('status', 'active')
            ->count();

        $courseRevenue = round((float) ELearnCourseEnrollment::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->where('status', 'active')
            ->sum('paid_price'), 2);

        $avgCompletion = round((float) ELearnCourseEnrollment::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->where('status', 'active')
            ->avg('progress_percent'), 1);

        $whiteboards = ELearnWhiteboard::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->where('status', 'active')
            ->with(['host', 'sessionGroups.group'])
            ->latest()
            ->limit(15)
            ->get()
            ->filter(fn (ELearnWhiteboard $b) => $this->access->canAccessWhiteboard($user, $b))
            ->take(6)
            ->values();

        $meetings = ELearnMeeting::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->whereIn('status', ['live', 'scheduled'])
            ->with(['host', 'sessionGroups.group'])
            ->withCount(['participants as active_participants_count' => fn ($q) => $q->whereNull('left_at')])
            ->latest()
            ->limit(15)
            ->get()
            ->filter(fn (ELearnMeeting $m) => $this->access->canAccessMeeting($user, $m))
            ->take(6)
            ->values();

        $recentCourses = (clone $coursesQuery)
            ->with(['levels', 'courseTeachers.teacher.user'])
            ->withCount(['lessons', 'enrollments'])
            ->latest()
            ->limit(6)
            ->get();

        $continueLearning = ELearnCourseEnrollment::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->with([
                'course.levels',
                'lastLesson',
                'lessonProgress' => fn ($q) => $q->latest('last_accessed_at'),
            ])
            ->latest('updated_at')
            ->limit(6)
            ->get()
            ->map(function (ELearnCourseEnrollment $enrollment): array {
                $lastProgress = $enrollment->lessonProgress->first();
                return [
                    'enrollment_id' => $enrollment->id,
                    'course_id' => $enrollment->course_id,
                    'course_title' => $enrollment->course?->title,
                    'cover_image' => $enrollment->course?->cover_image,
                    'progress_percent' => (float) $enrollment->progress_percent,
                    'last_lesson_id' => $enrollment->last_lesson_id ?? $lastProgress?->lesson_id,
                    'last_lesson_title' => $enrollment->lastLesson?->title,
                    'last_position_seconds' => (float) ($lastProgress?->last_position_seconds ?? 0),
                    'current_slide' => (int) ($lastProgress?->current_slide ?? 0),
                    'updated_at' => $enrollment->updated_at,
                ];
            })
            ->values();

        return response()->json([
            'school' => [
                'id' => $school->id,
                'name' => $school->name,
                'slug' => $school->slug,
                'plan' => $school->plan,
                'elearn_enabled' => $school->isElearnEnabled(),
            ],
            'permissions' => [
                'can_manage' => $canManage,
                'can_create_session' => $canCreate,
            ],
            'kpis' => [
                'total_courses' => $totalCourses,
                'published_courses' => $publishedCourses,
                'enrollments_count' => $enrollmentsCount,
                'course_revenue' => $canManage ? $courseRevenue : null,
                'avg_completion' => $avgCompletion,
                'active_whiteboards' => $whiteboards->count(),
                'live_meetings' => $meetings->where('status', 'live')->count(),
                'scheduled_meetings' => $meetings->where('status', 'scheduled')->count(),
            ],
            'whiteboards' => $whiteboards,
            'meetings' => $meetings,
            'recent_courses' => $recentCourses,
            'continue_learning' => $continueLearning,
        ], 200);
    }
}
