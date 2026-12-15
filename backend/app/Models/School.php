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
        'elearn' => 'global',
    ];

    public const DEFAULT_FEATURE_FLAGS = [
        'online_exams' => true,
        'elearn' => false,
        'library' => true,
        'dawarat' => true,
        'ai_agent' => true,
        'parent_portal' => true,
    ];

    protected $keyType = 'string';

    public $incrementing = false;

    protected $appends = [
        'module_scopes',
        'elearn_enabled',
        'feature_flags',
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
        'billing_cycle',
        'subscription_starts_at',
        'subscription_ends_at',
        'applied_discount_percent',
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
        'subscription_starts_at' => 'datetime',
        'subscription_ends_at' => 'datetime',
        'applied_discount_percent' => 'integer',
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

    public function isElearnEnabled(): bool
    {
        $settings = is_array($this->settings) ? $this->settings : [];
        if (array_key_exists('elearn_enabled', $settings) && $settings['elearn_enabled'] !== null) {
            return (bool) $settings['elearn_enabled'];
        }

        return in_array(strtolower((string) $this->plan), ['elearn', 'enterprise'], true);
    }

    public function getElearnEnabledAttribute(): bool
    {
        return $this->isElearnEnabled();
    }

    public function featureFlags(): array
    {
        $settings = is_array($this->settings) ? $this->settings : [];
        $stored = is_array($settings['feature_flags'] ?? null) ? $settings['feature_flags'] : [];
        $defaults = self::DEFAULT_FEATURE_FLAGS;
        $defaults['elearn'] = $this->isElearnEnabled();

        $normalized = [];
        foreach ($defaults as $flag => $defaultValue) {
            if (array_key_exists($flag, $stored)) {
                $normalized[$flag] = (bool) $stored[$flag];
            } else {
                $normalized[$flag] = $defaultValue;
            }
        }

        return $normalized;
    }

    public function isFeatureEnabled(string $flag): bool
    {
        $flags = $this->featureFlags();
        return (bool) ($flags[$flag] ?? true);
    }

    public function getFeatureFlagsAttribute(): array
    {
        return $this->featureFlags();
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
