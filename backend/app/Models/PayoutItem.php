<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PayoutItem extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'payout_id',
        'school_id',
        'source_type',
        'source_id',
        'recipient_key',
        'gross_amount',
        'payout_amount',
        'meta',
    ];

    protected $keyType = 'string';

    public $incrementing = false;

    protected $casts = [
        'gross_amount' => 'float',
        'payout_amount' => 'float',
        'meta' => 'array',
    ];

    public function payout()
    {
        return $this->belongsTo(Payout::class, 'payout_id');
    }
}
