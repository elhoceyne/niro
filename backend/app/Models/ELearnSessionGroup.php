<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ELearnSessionGroup extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'elearn_session_groups';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'session_type',
        'session_id',
        'group_id',
    ];

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class, 'group_id');
    }
}
