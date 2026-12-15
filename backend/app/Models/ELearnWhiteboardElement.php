<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ELearnWhiteboardElement extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'elearn_whiteboard_elements';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id',
        'whiteboard_id',
        'created_by_user_id',
        'type',
        'x',
        'y',
        'width',
        'height',
        'rotation',
        'z_index',
        'props_json',
        'version',
        'is_deleted',
    ];

    protected $casts = [
        'x' => 'float',
        'y' => 'float',
        'width' => 'float',
        'height' => 'float',
        'rotation' => 'float',
        'z_index' => 'integer',
        'props_json' => 'array',
        'version' => 'integer',
        'is_deleted' => 'boolean',
    ];

    public function whiteboard(): BelongsTo
    {
        return $this->belongsTo(ELearnWhiteboard::class, 'whiteboard_id');
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }
}
