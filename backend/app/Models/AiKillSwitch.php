<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AiKillSwitch extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'scope',
        'target_id',
        'school_id',
        'is_killed',
        'reason',
        'auto_triggered',
        'triggered_by',
        'expires_at',
    ];

    protected $casts = [
        'id' => 'string',
        'school_id' => 'string',
        'triggered_by' => 'string',
        'is_killed' => 'boolean',
        'auto_triggered' => 'boolean',
        'expires_at' => 'datetime',
    ];

    public function school(): BelongsTo
    {
        return $this->belongsTo(School::class);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query
            ->where('is_killed', true)
            ->where(function (Builder $q): void {
                $q->whereNull('expires_at')
                    ->orWhere('expires_at', '>', now());
            });
    }
}
