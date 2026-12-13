<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LandingPageTemplate extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id',
        'school_id',
        'name',
        'category',
        'description',
        'thumbnail',
        'schema',
        'global_styles',
        'is_global',
        'created_by',
    ];

    protected $casts = [
        'id' => 'string',
        'school_id' => 'string',
        'schema' => 'array',
        'global_styles' => 'array',
        'is_global' => 'boolean',
        'created_by' => 'string',
    ];

    public function school(): BelongsTo
    {
        return $this->belongsTo(School::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
