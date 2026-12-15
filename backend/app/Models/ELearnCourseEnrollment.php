<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ELearnCourseEnrollment extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected static ?string $tenantModule = 'elearn';

    protected $table = 'elearn_course_enrollments';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'school_id',
        'course_id',
        'student_id',
        'user_id',
        'original_price',
        'discount_amount',
        'paid_price',
        'payment_method',
        'status',
        'progress_percent',
        'last_lesson_id',
        'enrolled_at',
        'completed_at',
    ];

    protected $casts = [
        'original_price' => 'float',
        'discount_amount' => 'float',
        'paid_price' => 'float',
        'progress_percent' => 'float',
        'enrolled_at' => 'datetime',
        'completed_at' => 'datetime',
    ];

    public function course(): BelongsTo
    {
        return $this->belongsTo(ELearnCourse::class, 'course_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function lastLesson(): BelongsTo
    {
        return $this->belongsTo(ELearnCourseLesson::class, 'last_lesson_id');
    }

    public function lessonProgress(): HasMany
    {
        return $this->hasMany(ELearnLessonProgress::class, 'enrollment_id');
    }
}
