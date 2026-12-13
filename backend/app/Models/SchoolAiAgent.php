<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SchoolAiAgent extends Model
{
    use HasFactory, HasUuids;

    public const DEFAULT_DOMAINS = [
        'departments',
        'programs',
        'teachers',
        'library',
        'dawarat',
        'school_info',
    ];

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'school_id',
        'enabled',
        'name',
        'persona',
        'welcome_message',
        'model',
        'router_model',
        'allowed_domains',
        'custom_faq',
        'monthly_token_budget',
        'tokens_used_month',
        'requests_total',
        'requests_filtered_zero_token',
        'temperature',
        'max_output_tokens',
        'strict_grounding',
        'widget_color',
        'widget_position',
        'kill_switched',
        'kill_switch_reason',
        'kill_switched_at',
        'daily_token_budget',
        'tokens_used_today',
        'tokens_today_date',
        'per_user_daily_token_limit',
        'per_user_daily_request_limit',
    ];

    protected $casts = [
        'id' => 'string',
        'school_id' => 'string',
        'enabled' => 'boolean',
        'allowed_domains' => 'array',
        'custom_faq' => 'array',
        'monthly_token_budget' => 'integer',
        'tokens_used_month' => 'integer',
        'requests_total' => 'integer',
        'requests_filtered_zero_token' => 'integer',
        'temperature' => 'float',
        'max_output_tokens' => 'integer',
        'strict_grounding' => 'boolean',
        'kill_switched' => 'boolean',
        'kill_switched_at' => 'datetime',
        'daily_token_budget' => 'integer',
        'tokens_used_today' => 'integer',
        'per_user_daily_token_limit' => 'integer',
        'per_user_daily_request_limit' => 'integer',
    ];

    public function school(): BelongsTo
    {
        return $this->belongsTo(School::class);
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(AiAgentSession::class, 'school_id', 'school_id');
    }

    public static function forSchool(School $school): self
    {
        return static::firstOrCreate(
            ['school_id' => $school->id],
            [
                'enabled' => true,
                'name' => 'Campus AI Assistant',
                'welcome_message' => "Hello! I'm the {$school->name} assistant. Ask me about our departments, programs, teachers, workshops, or library store.",
                'model' => (string) config('services.gemini.model', 'gemini-3.5-flash-lite'),
                'router_model' => (string) config('services.gemini.router_model', 'gemini-3.5-flash-lite'),
                'allowed_domains' => self::DEFAULT_DOMAINS,
                'custom_faq' => [],
                'monthly_token_budget' => 500000,
                'tokens_used_month' => 0,
                'requests_total' => 0,
                'requests_filtered_zero_token' => 0,
                'temperature' => 0.3,
                'max_output_tokens' => 450,
                'strict_grounding' => true,
                'widget_position' => 'bottom-right',
                'kill_switched' => false,
                'daily_token_budget' => 50000,
                'tokens_used_today' => 0,
                'tokens_today_date' => now()->toDateString(),
                'per_user_daily_token_limit' => 5000,
                'per_user_daily_request_limit' => 30,
            ]
        );
    }
}
