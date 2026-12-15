<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ELearnSessionInvite extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'elearn_session_invites';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'session_type',
        'session_id',
        'user_id',
        'email',
        'role',
        'invited_by_user_id',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
