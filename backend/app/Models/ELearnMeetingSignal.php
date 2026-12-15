<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ELearnMeetingSignal extends Model
{
    use HasFactory;

    public $timestamps = false;

    protected $table = 'elearn_meeting_signals';

    protected $fillable = [
        'meeting_id',
        'from_user_id',
        'to_user_id',
        'type',
        'payload_json',
        'created_at',
    ];

    protected $casts = [
        'payload_json' => 'array',
        'created_at' => 'datetime',
    ];

    public function meeting(): BelongsTo
    {
        return $this->belongsTo(ELearnMeeting::class, 'meeting_id');
    }

    public function fromUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'from_user_id');
    }
}
