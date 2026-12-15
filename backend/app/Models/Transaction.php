<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Transaction extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'amount',
        'user_id',
        'school_id',
        'department_id',
        'actor_id',
        'direction',
        'type',
        'payment_method',
        'reference_type',
        'reference_id',
        'notes',
        'occurred_at',
    ];

    protected $keyType = 'string';
    public $incrementing = false;

    protected $casts = [
        'amount' => 'float',
        'occurred_at' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function actor()
    {
        return $this->belongsTo(User::class, 'actor_id');
    }

    public function school()
    {
        return $this->belongsTo(School::class);
    }

    public function department()
    {
        return $this->belongsTo(Department::class);
    }
}
