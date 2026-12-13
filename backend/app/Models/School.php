<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class School extends Model
{
    use HasFactory, HasUuids, SoftDeletes;

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id',
        'name',
        'slug',
        'domain',
        'tagline',
        'description',
        'logo_url',
        'primary_color',
        'secondary_color',
        'plan',
        'status',
        'owner_id',
        'settings',
        'max_departments',
        'max_students',
        'trial_ends_at',
    ];

    protected $casts = [
        'id' => 'string',
        'owner_id' => 'string',
        'settings' => 'array',
        'max_departments' => 'integer',
        'max_students' => 'integer',
        'trial_ends_at' => 'datetime',
    ];

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    public function departments(): HasMany
    {
        return $this->hasMany(Department::class)->orderBy('sort_order');
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'school_user')
            ->using(SchoolUser::class)
            ->withPivot(['department_id', 'role', 'is_default'])
            ->withTimestamps();
    }

    public function members(): BelongsToMany
    {
        return $this->users();
    }

    public function landingPages(): HasMany
    {
        return $this->hasMany(LandingPage::class);
    }

    public function landingPageTemplates(): HasMany
    {
        return $this->hasMany(LandingPageTemplate::class);
    }
}
