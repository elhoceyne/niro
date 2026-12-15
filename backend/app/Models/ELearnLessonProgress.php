<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ELearnLessonProgress extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected static ?string $tenantModule = 'elearn';

    protected $table = 'elearn_lesson_progress';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'school_id',
        'enrollment_id',
        'course_id',
        'lesson_id',
        'user_id',
        'last_position_seconds',
        'max_reached_seconds',
        'duration_seconds',
        'current_slide',
        'total_slides',
        'scroll_percent',
        'progress_percent',
        'completed_at',
        'last_accessed_at',
    ];

    protected $casts = [
        'last_position_seconds' => 'float',
        'max_reached_seconds' => 'float',
        'duration_seconds' => 'float',
        'current_slide' => 'integer',
        'total_slides' => 'integer',
        'scroll_percent' => 'float',
        'progress_percent' => 'float',
        'completed_at' => 'datetime',
        'last_accessed_at' => 'datetime',
    ];

    public function enrollment(): BelongsTo
    {
        return $this->belongsTo(ELearnCourseEnrollment::class, 'enrollment_id');
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(ELearnCourse::class, 'course_id');
    }

    public function lesson(): BelongsTo
    {
        return $this->belongsTo(ELearnCourseLesson::class, 'lesson_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
