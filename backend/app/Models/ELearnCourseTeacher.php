<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ELearnCourseTeacher extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'elearn_course_teachers';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'course_id',
        'teacher_id',
        'cut_type',
        'cut_value',
        'is_primary',
    ];

    protected $casts = [
        'cut_value' => 'float',
        'is_primary' => 'boolean',
    ];

    public function course(): BelongsTo
    {
        return $this->belongsTo(ELearnCourse::class, 'course_id');
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(Teacher::class, 'teacher_id');
    }
}
