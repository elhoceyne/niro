<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LandingPage extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id',
        'school_id',
        'department_id',
        'title',
        'slug',
        'is_home',
        'status',
        'published_at',
        'draft_schema',
        'published_schema',
        'global_styles',
        'seo',
        'created_by',
        'updated_by',
    ];

    protected $casts = [
        'id' => 'string',
        'school_id' => 'string',
        'department_id' => 'string',
        'is_home' => 'boolean',
        'published_at' => 'datetime',
        'draft_schema' => 'array',
        'published_schema' => 'array',
        'global_styles' => 'array',
        'seo' => 'array',
        'created_by' => 'string',
        'updated_by' => 'string',
    ];

    public function school(): BelongsTo
    {
        return $this->belongsTo(School::class);
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function revisions(): HasMany
    {
        return $this->hasMany(LandingPageRevision::class)->orderByDesc('created_at');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
