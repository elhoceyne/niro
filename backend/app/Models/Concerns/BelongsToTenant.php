<?php

namespace App\Models\Concerns;

use App\Models\School;
use App\Services\TenantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

trait BelongsToTenant
{
    public static function bootBelongsToTenant(): void
    {
        static::addGlobalScope('tenant', function (Builder $builder): void {
            $tenant = app(TenantContext::class);

            if ($tenant->hasSchool()) {
                $builder->where($builder->qualifyColumn('school_id'), $tenant->schoolId());
            }
        });

        static::creating(function (Model $model): void {
            $tenant = app(TenantContext::class);

            if ($tenant->hasSchool() && empty($model->getAttribute('school_id'))) {
                $model->setAttribute('school_id', $tenant->schoolId());
            }

            if (
                $tenant->departmentId() !== null
                && empty($model->getAttribute('department_id'))
                && in_array('department_id', $model->getFillable(), true)
            ) {
                $model->setAttribute('department_id', $tenant->departmentId());
            }
        });
    }

    public function school(): BelongsTo
    {
        return $this->belongsTo(School::class);
    }

    public function scopeWithoutTenantScope(Builder $query): Builder
    {
        return $query->withoutGlobalScope('tenant');
    }
}
