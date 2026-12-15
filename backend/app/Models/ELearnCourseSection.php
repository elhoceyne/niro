<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ELearnCourseSection extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'elearn_course_sections';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'course_id',
        'title',
        'sort_order',
    ];

    protected $casts = [
        'sort_order' => 'integer',
    ];

    public function course(): BelongsTo
    {
        return $this->belongsTo(ELearnCourse::class, 'course_id');
    }

    public function lessons(): HasMany
    {
        return $this->hasMany(ELearnCourseLesson::class, 'section_id')->orderBy('sort_order')->orderBy('created_at');
    }
}
