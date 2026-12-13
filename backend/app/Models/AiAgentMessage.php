<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AiAgentMessage extends Model
{
    use HasFactory, HasUuids;

    public $timestamps = false;

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'session_id',
        'school_id',
        'user_id',
        'visitor_key',
        'role',
        'content',
        'route_decision',
        'routed_domains',
        'sources',
        'prompt_tokens',
        'completion_tokens',
        'total_tokens',
        'estimated_tokens_saved',
        'latency_ms',
        'created_at',
    ];

    protected $casts = [
        'id' => 'string',
        'session_id' => 'string',
        'school_id' => 'string',
        'routed_domains' => 'array',
        'sources' => 'array',
        'prompt_tokens' => 'integer',
        'completion_tokens' => 'integer',
        'total_tokens' => 'integer',
        'estimated_tokens_saved' => 'integer',
        'latency_ms' => 'integer',
        'created_at' => 'datetime',
    ];

    public function session(): BelongsTo
    {
        return $this->belongsTo(AiAgentSession::class, 'session_id');
    }

    public function school(): BelongsTo
    {
        return $this->belongsTo(School::class);
    }
}
