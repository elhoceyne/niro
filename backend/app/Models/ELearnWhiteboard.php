<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class ELearnWhiteboard extends Model
{
    use BelongsToTenant, HasFactory, HasUuids, SoftDeletes;

    protected static ?string $tenantModule = 'elearn';

    protected $table = 'elearn_whiteboards';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'school_id',
        'department_id',
        'host_user_id',
        'title',
        'description',
        'access_mode',
        'delivery_mode',
        'join_code',
        'max_participants',
        'is_locked',
        'status',
        'viewport_json',
        'version',
    ];

    protected $casts = [
        'max_participants' => 'integer',
        'is_locked' => 'boolean',
        'viewport_json' => 'array',
        'version' => 'integer',
    ];

    public function host(): BelongsTo
    {
        return $this->belongsTo(User::class, 'host_user_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function elements(): HasMany
    {
        return $this->hasMany(ELearnWhiteboardElement::class, 'whiteboard_id')->orderBy('z_index')->orderBy('created_at');
    }

    public function sessionGroups(): HasMany
    {
        return $this->hasMany(ELearnSessionGroup::class, 'session_id')->where('session_type', 'whiteboard');
    }

    public function invites(): HasMany
    {
        return $this->hasMany(ELearnSessionInvite::class, 'session_id')->where('session_type', 'whiteboard');
    }
}
