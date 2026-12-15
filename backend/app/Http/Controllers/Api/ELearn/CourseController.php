<?php

namespace App\Http\Controllers\Api\ELearn;

use App\Http\Controllers\Api\ELearn\Concerns\ResolvesELearnContext;
use App\Http\Controllers\Controller;
use App\Models\ELearnCourse;
use App\Models\ELearnCourseEnrollment;
use App\Models\ELearnCourseLesson;
use App\Models\ELearnCourseSection;
use App\Models\ELearnCourseTeacher;
use App\Models\ELearnLessonProgress;
use App\Models\Level;
use App\Models\School;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\User;
use App\Models\Wallet;
use App\Services\ELearn\ELearnAccessService;
use App\Services\ELearn\PptxParserService;
use App\Services\TransactionLedgerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CourseController extends Controller
{
    use ResolvesELearnContext;

    public function __construct(
        protected ELearnAccessService $access,
        protected PptxParserService $pptxParser,
        protected TransactionLedgerService $ledger
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);
        $canManage = $this->access->canManageELearn($user, $school->id);
        $teacherId = $user->teacher?->id;

        $search = strtolower(trim((string) $request->query('search', '')));
        $status = $request->query('status');
        $levelId = $request->query('level_id');

        $courses = ELearnCourse::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->with(['levels', 'courseTeachers.teacher.user', 'department'])
            ->withCount(['sections', 'lessons', 'enrollments as active_enrollments_count' => fn ($q) => $q->where('status', 'active')])
            ->when(! $canManage, function ($q) use ($teacherId, $user): void {
                $q->where(function ($sub) use ($teacherId, $user): void {
                    $sub->where('status', 'published')
                        ->orWhere('created_by_user_id', $user->id);
                    if ($teacherId) {
                        $sub->orWhereHas('courseTeachers', fn ($ct) => $ct->where('teacher_id', $teacherId));
                    }
                });
            })
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($levelId, fn ($q) => $q->whereHas('levels', fn ($l) => $l->where('levels.id', $levelId)))
            ->when($search !== '', function ($q) use ($search): void {
                $q->where(function ($sub) use ($search): void {
                    $sub->whereRaw('LOWER(title) LIKE ?', ["%{$search}%"])
                        ->orWhereRaw('LOWER(COALESCE(target_audience, "")) LIKE ?', ["%{$search}%"])
                        ->orWhereRaw('LOWER(COALESCE(description, "")) LIKE ?', ["%{$search}%"]);
                });
            })
            ->latest()
            ->get();

        $myEnrollments = ELearnCourseEnrollment::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->get()
            ->keyBy('course_id');

        $courses->each(function (ELearnCourse $course) use ($myEnrollments, $user): void {
            $enrollment = $myEnrollments->get($course->id);
            $course->setAttribute('my_enrollment', $enrollment);
            $course->setAttribute('can_edit', $this->access->canEditCourse($user, $course));
        });

        return response()->json(['data' => $courses], 200);
    }

    public function publicIndex(Request $request, string $slug): JsonResponse
    {
        $school = School::query()
            ->where('slug', $slug)
            ->where('status', 'active')
            ->firstOrFail();

        if (! $school->isElearnEnabled()) {
            return response()->json(['data' => [], 'elearn_enabled' => false], 200);
        }

        $courses = ELearnCourse::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->where('status', 'published')
            ->with(['levels', 'courseTeachers.teacher.user'])
            ->withCount(['sections', 'lessons', 'enrollments as active_enrollments_count' => fn ($q) => $q->where('status', 'active')])
            ->latest('published_at')
            ->get();

        return response()->json(['data' => $courses, 'elearn_enabled' => true], 200);
    }

    public function store(Request $request): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        if (! $this->access->canCreateSession($user, $school->id)) {
            abort(403, 'You are not authorized to create E-Learn courses.');
        }

        $validated = $this->validateCourseRequest($request);

        $course = DB::transaction(function () use ($request, $validated, $school, $user): ELearnCourse {
            $coverUrl = $validated['cover_image'] ?? null;
            if ($request->hasFile('cover_file')) {
                $path = $request->file('cover_file')->store("elearn/covers/{$school->id}", 'public');
                $coverUrl = '/storage/' . ltrim($path, '/');
            }

            $slug = $this->generateUniqueCourseSlug($school->id, $validated['title']);
            $status = $validated['status'] ?? 'draft';

            $course = ELearnCourse::create([
                'school_id' => $school->id,
                'department_id' => $this->resolveDepartmentId($request, $school->id),
                'created_by_user_id' => $user->id,
                'title' => $validated['title'],
                'slug' => $slug,
                'target_audience' => $validated['target_audience'] ?? null,
                'description' => $validated['description'] ?? null,
                'cover_image' => $coverUrl,
                'price' => (float) ($validated['price'] ?? 0),
                'discount_price' => isset($validated['discount_price']) && $validated['discount_price'] !== ''
                    ? (float) $validated['discount_price']
                    : null,
                'discount_percent' => isset($validated['discount_percent']) && $validated['discount_percent'] !== ''
                    ? (float) $validated['discount_percent']
                    : null,
                'delivery_mode' => $validated['delivery_mode'] ?? 'online',
                'status' => $status,
                'has_certificate' => (bool) ($validated['has_certificate'] ?? false),
                'max_enrollments' => isset($validated['max_enrollments']) && $validated['max_enrollments'] !== ''
                    ? (int) $validated['max_enrollments']
                    : null,
                'published_at' => $status === 'published' ? now() : null,
            ]);

            $this->syncLevelsAndTeachers($course, $school->id, $validated['level_ids'] ?? [], $validated['teachers'] ?? []);

            return $course;
        });

        $course->load(['levels', 'courseTeachers.teacher.user', 'sections.lessons']);
        $course->setAttribute('can_edit', true);

        return response()->json(['course' => $course], 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $course = ELearnCourse::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->with([
                'levels',
                'department',
                'courseTeachers.teacher.user',
                'sections.lessons' => fn ($q) => $q->orderBy('sort_order')->orderBy('created_at'),
                'lessons' => fn ($q) => $q->orderBy('sort_order')->orderBy('created_at'),
            ])
            ->withCount(['enrollments as active_enrollments_count' => fn ($q) => $q->where('status', 'active')])
            ->findOrFail($id);

        $canEdit = $this->access->canEditCourse($user, $course);
        if ($course->status !== 'published' && ! $canEdit) {
            abort(403, 'This course is not published yet.');
        }

        $enrollment = ELearnCourseEnrollment::withoutGlobalScope('tenant')
            ->where('course_id', $course->id)
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->first();

        $progressByLesson = [];
        if ($enrollment) {
            $progressByLesson = ELearnLessonProgress::withoutGlobalScope('tenant')
                ->where('enrollment_id', $enrollment->id)
                ->get()
                ->keyBy('lesson_id');
        }

        $course->setAttribute('can_edit', $canEdit);
        $course->setAttribute('my_enrollment', $enrollment);
        $course->setAttribute('lesson_progress', $progressByLesson);

        return response()->json(['course' => $course], 200);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $course = ELearnCourse::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if (! $this->access->canEditCourse($user, $course)) {
            abort(403, 'You are not authorized to edit this course.');
        }

        $validated = $this->validateCourseRequest($request, isUpdate: true);

        DB::transaction(function () use ($request, $course, $validated, $school): void {
            if ($request->hasFile('cover_file')) {
                $path = $request->file('cover_file')->store("elearn/covers/{$school->id}", 'public');
                $validated['cover_image'] = '/storage/' . ltrim($path, '/');
            }

            $fillableData = collect($validated)
                ->except(['level_ids', 'teachers', 'cover_file'])
                ->toArray();

            if (array_key_exists('discount_price', $fillableData) && $fillableData['discount_price'] === '') {
                $fillableData['discount_price'] = null;
            }
            if (array_key_exists('discount_percent', $fillableData) && $fillableData['discount_percent'] === '') {
                $fillableData['discount_percent'] = null;
            }
            if (array_key_exists('max_enrollments', $fillableData) && $fillableData['max_enrollments'] === '') {
                $fillableData['max_enrollments'] = null;
            }

            $course->fill($fillableData);
            if (($validated['status'] ?? null) === 'published' && ! $course->published_at) {
                $course->published_at = now();
            }
            $course->save();

            if (array_key_exists('level_ids', $validated) || array_key_exists('teachers', $validated)) {
                $this->syncLevelsAndTeachers(
                    $course,
                    $school->id,
                    $validated['level_ids'] ?? null,
                    $validated['teachers'] ?? null
                );
            }
        });

        $course->load(['levels', 'courseTeachers.teacher.user', 'sections.lessons']);
        $course->setAttribute('can_edit', true);

        return response()->json(['course' => $course], 200);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $course = ELearnCourse::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if (! $this->access->canEditCourse($user, $course)) {
            abort(403, 'You are not authorized to delete this course.');
        }

        $course->delete();

        return response()->json(['message' => 'Course deleted.'], 200);
    }

    public function storeSection(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $course = ELearnCourse::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if (! $this->access->canEditCourse($user, $course)) {
            abort(403, 'You are not authorized to edit this course.');
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $nextOrder = $validated['sort_order'] ?? (($course->sections()->max('sort_order') ?? -1) + 1);
        $section = ELearnCourseSection::create([
            'course_id' => $course->id,
            'title' => $validated['title'],
            'sort_order' => $nextOrder,
        ]);

        return response()->json(['section' => $section->load('lessons')], 201);
    }

    public function updateSection(Request $request, string $sectionId): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $section = ELearnCourseSection::with('course')->findOrFail($sectionId);
        if (! $section->course || $section->course->school_id !== $school->id || ! $this->access->canEditCourse($user, $section->course)) {
            abort(403, 'You are not authorized to update this section.');
        }

        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $section->update($validated);

        return response()->json(['section' => $section->load('lessons')], 200);
    }

    public function destroySection(Request $request, string $sectionId): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $section = ELearnCourseSection::with('course')->findOrFail($sectionId);
        if (! $section->course || $section->course->school_id !== $school->id || ! $this->access->canEditCourse($user, $section->course)) {
            abort(403, 'You are not authorized to delete this section.');
        }

        $section->delete();

        return response()->json(['message' => 'Section deleted.'], 200);
    }

    public function storeLesson(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $course = ELearnCourse::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if (! $this->access->canEditCourse($user, $course)) {
            abort(403, 'You are not authorized to edit this course.');
        }

        $validated = $request->validate([
            'section_id' => ['nullable', 'uuid'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'content_type' => ['required', 'string', 'in:markdown,slides,video,stream'],
            'content_md' => ['nullable', 'string'],
            'stream_url' => ['nullable', 'string', 'max:1000'],
            'duration_seconds' => ['nullable', 'integer', 'min:0'],
            'is_preview' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'slides_json' => ['nullable'],
            'media_file' => ['nullable', 'file', 'max:256000'],
        ]);

        if (! empty($validated['section_id'])) {
            $validSection = ELearnCourseSection::query()
                ->where('id', $validated['section_id'])
                ->where('course_id', $course->id)
                ->exists();
            if (! $validSection) {
                abort(422, 'Selected section does not belong to this course.');
            }
        }

        $lessonId = (string) Str::uuid();
        $nextOrder = $validated['sort_order'] ?? (($course->lessons()->max('sort_order') ?? -1) + 1);
        $mediaPath = null;
        $mediaMime = null;
        $slidesJson = $this->decodeSlidesJson($validated['slides_json'] ?? null);

        if ($request->hasFile('media_file')) {
            $file = $request->file('media_file');
            $mediaPath = $file->store("elearn/lessons/{$course->id}", 'local');
            $mediaMime = $file->getMimeType() ?: $file->getClientMimeType();

            if ($validated['content_type'] === 'slides') {
                $publicPath = $file->store("elearn/slides/{$lessonId}", 'public');
                $mediaPath = $publicPath;
                $parsed = $this->pptxParser->parseUploadedDeck($file, $lessonId, '/storage/' . ltrim($publicPath, '/'));
                if (! empty($parsed)) {
                    $slidesJson = $parsed;
                }
            }
        }

        $lesson = ELearnCourseLesson::create([
            'id' => $lessonId,
            'course_id' => $course->id,
            'section_id' => $validated['section_id'] ?? null,
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'content_type' => $validated['content_type'],
            'content_md' => $validated['content_md'] ?? null,
            'media_path' => $mediaPath,
            'media_mime' => $mediaMime,
            'stream_url' => $validated['stream_url'] ?? null,
            'slides_json' => $slidesJson,
            'duration_seconds' => (int) ($validated['duration_seconds'] ?? 0),
            'is_preview' => (bool) ($validated['is_preview'] ?? false),
            'sort_order' => (int) $nextOrder,
        ]);

        return response()->json(['lesson' => $lesson], 201);
    }

    public function updateLesson(Request $request, string $lessonId): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $lesson = ELearnCourseLesson::with('course')->findOrFail($lessonId);
        if (! $lesson->course || $lesson->course->school_id !== $school->id || ! $this->access->canEditCourse($user, $lesson->course)) {
            abort(403, 'You are not authorized to update this lesson.');
        }

        $validated = $request->validate([
            'section_id' => ['sometimes', 'nullable', 'uuid'],
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'content_type' => ['sometimes', 'string', 'in:markdown,slides,video,stream'],
            'content_md' => ['sometimes', 'nullable', 'string'],
            'stream_url' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'duration_seconds' => ['sometimes', 'integer', 'min:0'],
            'is_preview' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'slides_json' => ['sometimes', 'nullable'],
            'media_file' => ['sometimes', 'nullable', 'file', 'max:256000'],
        ]);

        $contentType = $validated['content_type'] ?? $lesson->content_type;

        if ($request->hasFile('media_file')) {
            $file = $request->file('media_file');
            if ($contentType === 'slides') {
                $publicPath = $file->store("elearn/slides/{$lesson->id}", 'public');
                $lesson->media_path = $publicPath;
                $lesson->media_mime = $file->getMimeType() ?: $file->getClientMimeType();
                $parsed = $this->pptxParser->parseUploadedDeck($file, $lesson->id, '/storage/' . ltrim($publicPath, '/'));
                if (! empty($parsed)) {
                    $lesson->slides_json = $parsed;
                }
            } else {
                $lesson->media_path = $file->store("elearn/lessons/{$lesson->course_id}", 'local');
                $lesson->media_mime = $file->getMimeType() ?: $file->getClientMimeType();
            }
        }

        foreach (['section_id', 'title', 'description', 'content_type', 'content_md', 'stream_url', 'duration_seconds', 'is_preview', 'sort_order'] as $field) {
            if (array_key_exists($field, $validated)) {
                $lesson->{$field} = $validated[$field];
            }
        }

        if (array_key_exists('slides_json', $validated) && ! $request->hasFile('media_file')) {
            $decoded = $this->decodeSlidesJson($validated['slides_json']);
            if ($decoded !== null) {
                $lesson->slides_json = $decoded;
            }
        }

        $lesson->save();

        return response()->json(['lesson' => $lesson], 200);
    }

    public function destroyLesson(Request $request, string $lessonId): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $lesson = ELearnCourseLesson::with('course')->findOrFail($lessonId);
        if (! $lesson->course || $lesson->course->school_id !== $school->id || ! $this->access->canEditCourse($user, $lesson->course)) {
            abort(403, 'You are not authorized to delete this lesson.');
        }

        $lesson->delete();

        return response()->json(['message' => 'Lesson deleted.'], 200);
    }

    public function uploadMedia(Request $request): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);
        if (! $this->access->canCreateSession($user, $school->id)) {
            abort(403, 'You are not authorized to upload course media.');
        }

        $request->validate([
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,gif,svg,pdf,pptx', 'max:51200'],
        ]);

        $path = $request->file('file')->store("elearn/media/{$school->id}", 'public');

        return response()->json([
            'url' => '/storage/' . ltrim($path, '/'),
            'path' => $path,
        ], 201);
    }

    public function streamLessonMedia(Request $request, string $lessonId): StreamedResponse|JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $lesson = ELearnCourseLesson::with('course')->findOrFail($lessonId);
        $course = $lesson->course;

        if (! $course) {
            abort(404);
        }

        if ($user->role !== 'admin' && ! $user->belongsToSchool($course->school_id)) {
            abort(403, 'You do not have access to this school course.');
        }

        $hasAccess = $lesson->is_preview
            || $this->access->canEditCourse($user, $course)
            || ELearnCourseEnrollment::withoutGlobalScope('tenant')
                ->where('course_id', $course->id)
                ->where('user_id', $user->id)
                ->where('status', 'active')
                ->exists();

        if (! $hasAccess) {
            abort(403, 'Enroll in this course to stream lesson media.');
        }

        if (! $lesson->media_path) {
            abort(404, 'No media uploaded for this lesson.');
        }

        $disk = Storage::disk('local')->exists($lesson->media_path)
            ? Storage::disk('local')
            : (Storage::disk('public')->exists($lesson->media_path) ? Storage::disk('public') : null);

        if (! $disk) {
            abort(404, 'Media file not found.');
        }

        $fullPath = $disk->path($lesson->media_path);
        $fileSize = filesize($fullPath);
        $mimeType = $lesson->media_mime ?: 'video/mp4';

        $start = 0;
        $end = max(0, $fileSize - 1);
        $status = 200;
        $headers = [
            'Content-Type' => $mimeType,
            'Accept-Ranges' => 'bytes',
            'Cache-Control' => 'private, max-age=3600',
        ];

        $rangeHeader = $request->header('Range');
        if ($rangeHeader && preg_match('/bytes=(\d*)-(\d*)/i', $rangeHeader, $matches)) {
            if ($matches[1] !== '') {
                $start = (int) $matches[1];
            }
            if ($matches[2] !== '') {
                $end = min($end, (int) $matches[2]);
            }
            if ($start > $end || $start >= $fileSize) {
                return response()->json(['message' => 'Requested range not satisfiable'], 416, [
                    'Content-Range' => "bytes */{$fileSize}",
                ]);
            }
            $status = 206;
            $headers['Content-Range'] = "bytes {$start}-{$end}/{$fileSize}";
        }

        $length = max(0, $end - $start + 1);
        $headers['Content-Length'] = (string) $length;

        return new StreamedResponse(function () use ($fullPath, $start, $length): void {
            $handle = fopen($fullPath, 'rb');
            if ($handle === false) {
                return;
            }
            try {
                if ($start > 0) {
                    fseek($handle, $start);
                }
                $remaining = $length;
                $chunkSize = 262144; // 256 KB low-RAM streaming chunks
                while ($remaining > 0 && ! feof($handle)) {
                    $read = min($chunkSize, $remaining);
                    $buffer = fread($handle, $read);
                    if ($buffer === false || $buffer === '') {
                        break;
                    }
                    echo $buffer;
                    flush();
                    $remaining -= strlen($buffer);
                }
            } finally {
                fclose($handle);
            }
        }, $status, $headers);
    }

    public function enroll(Request $request, string $id): JsonResponse
    {
        $actor = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $course = ELearnCourse::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if ($course->status !== 'published' && ! $this->access->canEditCourse($actor, $course)) {
            abort(422, 'Course is not published for enrollment yet.');
        }

        $validated = $request->validate([
            'student_id' => ['nullable', 'uuid'],
            'user_id' => ['nullable', 'uuid'],
            'payment_method' => ['nullable', 'string', 'in:wallet,cash,bank_transfer,card,free'],
        ]);

        $canManage = $this->access->canManageELearn($actor, $school->id);

        $targetUser = $actor;
        $student = $actor->student;
        if (! empty($validated['student_id'])) {
            $student = Student::with('user')->findOrFail($validated['student_id']);
            if (! $student->user || ! $student->user->belongsToSchool($school->id)) {
                abort(403, 'Student does not belong to this school.');
            }
            $targetUser = $student->user;
        } elseif (! empty($validated['user_id'])) {
            $targetUser = User::findOrFail($validated['user_id']);
            if ($targetUser->role !== 'admin' && ! $targetUser->belongsToSchool($school->id)) {
                abort(403, 'User does not belong to this school.');
            }
            $student = $targetUser->student;
        }

        if ($targetUser->id !== $actor->id && ! $canManage) {
            abort(403, 'Only school staff can enroll other users.');
        }

        $existing = ELearnCourseEnrollment::withoutGlobalScope('tenant')
            ->where('course_id', $course->id)
            ->where('user_id', $targetUser->id)
            ->where('status', 'active')
            ->first();

        if ($existing) {
            return response()->json([
                'message' => 'Already enrolled in this course.',
                'enrollment' => $existing,
            ], 200);
        }

        if ($course->max_enrollments) {
            $currentCount = ELearnCourseEnrollment::withoutGlobalScope('tenant')
                ->where('course_id', $course->id)
                ->where('status', 'active')
                ->count();
            if ($currentCount >= $course->max_enrollments) {
                return response()->json(['message' => 'This course has reached its maximum capacity.'], 422);
            }
        }

        $originalPrice = round((float) $course->price, 2);
        $effectivePrice = $course->effective_price;
        $discountAmount = round(max(0, $originalPrice - $effectivePrice), 2);
        $paymentMethod = $effectivePrice <= 0 ? 'free' : ($validated['payment_method'] ?? ($canManage ? 'cash' : 'wallet'));

        if ($effectivePrice > 0 && in_array($paymentMethod, ['cash', 'bank_transfer', 'card', 'free'], true) && ! $canManage) {
            $paymentMethod = 'wallet';
        }

        $enrollment = DB::transaction(function () use (
            $course,
            $school,
            $student,
            $targetUser,
            $actor,
            $originalPrice,
            $discountAmount,
            $effectivePrice,
            $paymentMethod
        ): ELearnCourseEnrollment {
            if ($effectivePrice > 0 && $paymentMethod === 'wallet') {
                $wallet = $this->ledger->schoolWalletForUser($targetUser, $school->id);
                $lockedWallet = Wallet::query()->whereKey($wallet->id)->lockForUpdate()->firstOrFail();
                if ((float) $lockedWallet->balance < $effectivePrice) {
                    abort(422, 'Insufficient wallet balance to enroll in this course.');
                }
                $lockedWallet->balance = (float) $lockedWallet->balance - $effectivePrice;
                $lockedWallet->save();
            }

            $enrollment = ELearnCourseEnrollment::updateOrCreate(
                [
                    'course_id' => $course->id,
                    'user_id' => $targetUser->id,
                ],
                [
                    'school_id' => $school->id,
                    'student_id' => $student?->id,
                    'original_price' => $originalPrice,
                    'discount_amount' => $discountAmount,
                    'paid_price' => $effectivePrice,
                    'payment_method' => $paymentMethod,
                    'status' => 'active',
                    'progress_percent' => 0,
                    'enrolled_at' => now(),
                ]
            );

            if ($effectivePrice > 0) {
                $this->ledger->record([
                    'school_id' => $school->id,
                    'department_id' => $course->department_id,
                    'user_id' => $targetUser->id,
                    'actor_id' => $actor->id,
                    'direction' => 'in',
                    'type' => 'course_enrollment',
                    'payment_method' => $paymentMethod,
                    'amount' => $effectivePrice,
                    'reference_type' => 'elearn_course_enrollment',
                    'reference_id' => $enrollment->id,
                    'notes' => 'E-Learn Course: ' . $course->title,
                ]);
            }

            return $enrollment;
        });

        return response()->json(['enrollment' => $enrollment->load(['course', 'student.user'])], 201);
    }

    public function enrollments(Request $request, string $id): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $course = ELearnCourse::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->findOrFail($id);

        if (! $this->access->canEditCourse($user, $course)) {
            abort(403, 'You are not authorized to view course enrollments.');
        }

        $enrollments = ELearnCourseEnrollment::withoutGlobalScope('tenant')
            ->where('course_id', $course->id)
            ->with(['user', 'student.user', 'lastLesson'])
            ->latest('enrolled_at')
            ->get();

        return response()->json(['data' => $enrollments], 200);
    }

    public function updateProgress(Request $request, string $lessonId): JsonResponse
    {
        $user = auth('api')->user() ?? $request->user();
        $school = $this->resolveELearnSchool($request);

        $lesson = ELearnCourseLesson::with('course')->findOrFail($lessonId);
        $course = $lesson->course;

        if (! $course || $course->school_id !== $school->id) {
            abort(404);
        }

        $enrollment = ELearnCourseEnrollment::withoutGlobalScope('tenant')
            ->where('course_id', $course->id)
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->first();

        if (! $enrollment) {
            abort(403, 'You are not enrolled in this course.');
        }

        $validated = $request->validate([
            'last_position_seconds' => ['nullable', 'numeric', 'min:0'],
            'duration_seconds' => ['nullable', 'numeric', 'min:0'],
            'current_slide' => ['nullable', 'integer', 'min:0'],
            'total_slides' => ['nullable', 'integer', 'min:0'],
            'scroll_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'mark_completed' => ['nullable', 'boolean'],
        ]);

        $progress = ELearnLessonProgress::query()
            ->where('enrollment_id', $enrollment->id)
            ->where('lesson_id', $lesson->id)
            ->first();

        $lastPos = array_key_exists('last_position_seconds', $validated)
            ? (float) $validated['last_position_seconds']
            : (float) ($progress?->last_position_seconds ?? 0);
        $duration = array_key_exists('duration_seconds', $validated)
            ? (float) $validated['duration_seconds']
            : (float) ($progress?->duration_seconds ?? $lesson->duration_seconds ?? 0);
        $maxReached = max((float) ($progress?->max_reached_seconds ?? 0), $lastPos);
        $currentSlide = array_key_exists('current_slide', $validated)
            ? (int) $validated['current_slide']
            : (int) ($progress?->current_slide ?? 0);
        $totalSlides = array_key_exists('total_slides', $validated)
            ? (int) $validated['total_slides']
            : (int) ($progress?->total_slides ?? count($lesson->slides_json ?? []));
        $scrollPercent = array_key_exists('scroll_percent', $validated)
            ? max((float) ($progress?->scroll_percent ?? 0), (float) $validated['scroll_percent'])
            : (float) ($progress?->scroll_percent ?? 0);

        $computedPct = (float) ($progress?->progress_percent ?? 0);
        if (! empty($validated['mark_completed'])) {
            $computedPct = 100.0;
        } elseif ($duration > 0) {
            $videoPct = round(min(100.0, ($maxReached / $duration) * 100), 2);
            $computedPct = max($computedPct, $videoPct);
        } elseif ($totalSlides > 0) {
            $slidePct = round(min(100.0, (($currentSlide + 1) / $totalSlides) * 100), 2);
            $computedPct = max($computedPct, $slidePct);
        } elseif ($scrollPercent > 0) {
            $computedPct = max($computedPct, round($scrollPercent, 2));
        }

        if ($computedPct >= 90.0) {
            $computedPct = 100.0;
        }

        $completedAt = $progress?->completed_at;
        if ($computedPct >= 100.0 && ! $completedAt) {
            $completedAt = now();
        }

        $record = ELearnLessonProgress::updateOrCreate(
            [
                'enrollment_id' => $enrollment->id,
                'lesson_id' => $lesson->id,
            ],
            [
                'school_id' => $school->id,
                'course_id' => $course->id,
                'user_id' => $user->id,
                'last_position_seconds' => $lastPos,
                'max_reached_seconds' => $maxReached,
                'duration_seconds' => $duration,
                'current_slide' => $currentSlide,
                'total_slides' => $totalSlides,
                'scroll_percent' => $scrollPercent,
                'progress_percent' => $computedPct,
                'completed_at' => $completedAt,
                'last_accessed_at' => now(),
            ]
        );

        // Recompute overall course completion across all lessons in the course
        $totalLessons = max(1, $course->lessons()->count());
        $sumPercent = (float) ELearnLessonProgress::withoutGlobalScope('tenant')
            ->where('enrollment_id', $enrollment->id)
            ->sum('progress_percent');
        $coursePercent = round(min(100.0, $sumPercent / $totalLessons), 2);

        $enrollment->last_lesson_id = $lesson->id;
        $enrollment->progress_percent = $coursePercent;
        if ($coursePercent >= 100.0 && ! $enrollment->completed_at) {
            $enrollment->completed_at = now();
        }
        $enrollment->save();

        return response()->json([
            'lesson_progress' => $record,
            'course_progress_percent' => (float) $enrollment->progress_percent,
            'last_lesson_id' => $enrollment->last_lesson_id,
        ], 200);
    }

    private function validateCourseRequest(Request $request, bool $isUpdate = false): array
    {
        return $request->validate([
            'title' => $isUpdate ? ['sometimes', 'required', 'string', 'max:255'] : ['required', 'string', 'max:255'],
            'target_audience' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'description' => ['sometimes', 'nullable', 'string'],
            'department_id' => ['sometimes', 'nullable', 'uuid'],
            'cover_image' => ['sometimes', 'nullable', 'string', 'max:500'],
            'cover_file' => ['sometimes', 'nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:8192'],
            'price' => ['sometimes', 'numeric', 'min:0'],
            'discount_price' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'discount_percent' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
            'delivery_mode' => ['sometimes', 'string', 'in:online,in_class,hybrid'],
            'status' => ['sometimes', 'string', 'in:draft,published,archived'],
            'has_certificate' => ['sometimes', 'boolean'],
            'max_enrollments' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'level_ids' => ['sometimes', 'array'],
            'level_ids.*' => ['uuid'],
            'teachers' => ['sometimes', 'array'],
            'teachers.*.teacher_id' => ['required', 'uuid'],
            'teachers.*.cut_type' => ['required', 'string', 'in:fixed,percentage'],
            'teachers.*.cut_value' => ['required', 'numeric', 'min:0'],
            'teachers.*.is_primary' => ['nullable', 'boolean'],
        ]);
    }

    private function syncLevelsAndTeachers(
        ELearnCourse $course,
        string $schoolId,
        ?array $levelIds,
        ?array $teachers
    ): void {
        if ($levelIds !== null) {
            $validLevels = Level::withoutGlobalScope('tenant')
                ->where('school_id', $schoolId)
                ->whereIn('id', $levelIds)
                ->pluck('id')
                ->all();
            $course->levels()->sync($validLevels);
        }

        if ($teachers !== null) {
            ELearnCourseTeacher::query()->where('course_id', $course->id)->delete();
            foreach ($teachers as $idx => $tSpec) {
                $teacher = Teacher::with('user')->find($tSpec['teacher_id']);
                if (! $teacher || ! $teacher->user || ! $teacher->user->belongsToSchool($schoolId)) {
                    continue;
                }
                ELearnCourseTeacher::create([
                    'course_id' => $course->id,
                    'teacher_id' => $teacher->id,
                    'cut_type' => $tSpec['cut_type'] === 'fixed' ? 'fixed' : 'percentage',
                    'cut_value' => (float) ($tSpec['cut_value'] ?? 0),
                    'is_primary' => array_key_exists('is_primary', $tSpec) ? (bool) $tSpec['is_primary'] : ($idx === 0),
                ]);
            }
        }
    }

    private function decodeSlidesJson(mixed $raw): ?array
    {
        if (is_array($raw)) {
            return $raw;
        }
        if (is_string($raw) && trim($raw) !== '') {
            $decoded = json_decode($raw, true);
            return is_array($decoded) ? $decoded : null;
        }

        return null;
    }

    private function generateUniqueCourseSlug(string $schoolId, string $title): string
    {
        $base = Str::slug($title) ?: 'course-' . Str::lower(Str::random(6));
        $base = Str::limit($base, 90, '');
        $candidate = $base;
        $counter = 2;

        while (
            ELearnCourse::withTrashed()
                ->withoutGlobalScope('tenant')
                ->where('school_id', $schoolId)
                ->where('slug', $candidate)
                ->exists()
        ) {
            $candidate = $base . '-' . $counter;
            $counter++;
        }

        return $candidate;
    }
}
