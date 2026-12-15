<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ELearnCourseLesson extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'elearn_course_lessons';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'course_id',
        'section_id',
        'title',
        'description',
        'content_type',
        'content_md',
        'media_path',
        'media_mime',
        'stream_url',
        'slides_json',
        'attachments_json',
        'duration_seconds',
        'is_preview',
        'sort_order',
    ];

    protected $casts = [
        'slides_json' => 'array',
        'attachments_json' => 'array',
        'duration_seconds' => 'integer',
        'is_preview' => 'boolean',
        'sort_order' => 'integer',
    ];

    public function course(): BelongsTo
    {
        return $this->belongsTo(ELearnCourse::class, 'course_id');
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(ELearnCourseSection::class, 'section_id');
    }

    public function progressRecords(): HasMany
    {
        return $this->hasMany(ELearnLessonProgress::class, 'lesson_id');
    }
}
