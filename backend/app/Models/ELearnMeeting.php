<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class ELearnMeeting extends Model
{
    use BelongsToTenant, HasFactory, HasUuids, SoftDeletes;

    protected static ?string $tenantModule = 'elearn';

    protected $table = 'elearn_meetings';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'school_id',
        'department_id',
        'host_user_id',
        'whiteboard_id',
        'title',
        'description',
        'access_mode',
        'delivery_mode',
        'room_mode',
        'join_code',
        'max_participants',
        'is_locked',
        'status',
        'scheduled_at',
        'started_at',
        'ended_at',
    ];

    protected $casts = [
        'max_participants' => 'integer',
        'is_locked' => 'boolean',
        'scheduled_at' => 'datetime',
        'started_at' => 'datetime',
        'ended_at' => 'datetime',
    ];

    public function host(): BelongsTo
    {
        return $this->belongsTo(User::class, 'host_user_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function whiteboard(): BelongsTo
    {
        return $this->belongsTo(ELearnWhiteboard::class, 'whiteboard_id');
    }

    public function participants(): HasMany
    {
        return $this->hasMany(ELearnMeetingParticipant::class, 'meeting_id');
    }

    public function sessionGroups(): HasMany
    {
        return $this->hasMany(ELearnSessionGroup::class, 'session_id')->where('session_type', 'meeting');
    }

    public function invites(): HasMany
    {
        return $this->hasMany(ELearnSessionInvite::class, 'session_id')->where('session_type', 'meeting');
    }
}
