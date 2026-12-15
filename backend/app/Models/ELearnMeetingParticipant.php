<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ELearnMeetingParticipant extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'elearn_meeting_participants';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'meeting_id',
        'user_id',
        'role',
        'is_muted',
        'is_camera_off',
        'hand_raised',
        'joined_at',
        'last_seen_at',
        'left_at',
    ];

    protected $casts = [
        'is_muted' => 'boolean',
        'is_camera_off' => 'boolean',
        'hand_raised' => 'boolean',
        'joined_at' => 'datetime',
        'last_seen_at' => 'datetime',
        'left_at' => 'datetime',
    ];

    public function meeting(): BelongsTo
    {
        return $this->belongsTo(ELearnMeeting::class, 'meeting_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
