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

    public const DEFAULT_MODULE_SCOPES = [
        'groups' => 'department',
        'teachers' => 'department',
        'library' => 'global',
        'dawarat' => 'global',
        'exams' => 'department',
        'news' => 'global',
    ];

    protected $keyType = 'string';

    public $incrementing = false;

    protected $appends = [
        'module_scopes',
    ];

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

    public static function normalizeModuleScopes(?array $input = null): array
    {
        $normalized = self::DEFAULT_MODULE_SCOPES;
        if (! is_array($input)) {
            return $normalized;
        }

        foreach (array_keys(self::DEFAULT_MODULE_SCOPES) as $module) {
            $value = $input[$module] ?? null;
            if (in_array($value, ['global', 'department'], true)) {
                $normalized[$module] = $value;
            }
        }

        return $normalized;
    }

    public function moduleScopes(): array
    {
        $settings = is_array($this->settings) ? $this->settings : [];
        return self::normalizeModuleScopes($settings['module_scopes'] ?? null);
    }

    public function moduleScope(string $module): string
    {
        $scopes = $this->moduleScopes();
        return $scopes[$module] ?? 'department';
    }

    public function isDepartmentScoped(string $module): bool
    {
        return $this->moduleScope($module) === 'department';
    }

    public function getModuleScopesAttribute(): array
    {
        return $this->moduleScopes();
    }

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
