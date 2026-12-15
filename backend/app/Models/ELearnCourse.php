<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class ELearnCourse extends Model
{
    use BelongsToTenant, HasFactory, HasUuids, SoftDeletes;

    protected static ?string $tenantModule = 'elearn';

    protected $table = 'elearn_courses';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $appends = [
        'effective_price',
    ];

    protected $fillable = [
        'school_id',
        'department_id',
        'created_by_user_id',
        'title',
        'slug',
        'target_audience',
        'description',
        'cover_image',
        'price',
        'discount_price',
        'discount_percent',
        'delivery_mode',
        'status',
        'has_certificate',
        'max_enrollments',
        'published_at',
    ];

    protected $casts = [
        'price' => 'float',
        'discount_price' => 'float',
        'discount_percent' => 'float',
        'has_certificate' => 'boolean',
        'max_enrollments' => 'integer',
        'published_at' => 'datetime',
    ];

    public function getEffectivePriceAttribute(): float
    {
        $price = max(0.0, (float) ($this->price ?? 0));
        if ($this->discount_price !== null) {
            return round(max(0.0, min($price, (float) $this->discount_price)), 2);
        }
        if ($this->discount_percent !== null && (float) $this->discount_percent > 0) {
            $pct = min(100.0, max(0.0, (float) $this->discount_percent));
            return round($price * (1 - $pct / 100), 2);
        }

        return round($price, 2);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function levels(): BelongsToMany
    {
        return $this->belongsToMany(Level::class, 'elearn_course_levels', 'course_id', 'level_id');
    }

    public function courseTeachers(): HasMany
    {
        return $this->hasMany(ELearnCourseTeacher::class, 'course_id')->orderByDesc('is_primary');
    }

    public function sections(): HasMany
    {
        return $this->hasMany(ELearnCourseSection::class, 'course_id')->orderBy('sort_order')->orderBy('created_at');
    }

    public function lessons(): HasMany
    {
        return $this->hasMany(ELearnCourseLesson::class, 'course_id')->orderBy('sort_order')->orderBy('created_at');
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(ELearnCourseEnrollment::class, 'course_id');
    }
}
