<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Payout extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected $fillable = [
        'school_id',
        'department_id',
        'category',
        'recipient_type',
        'recipient_teacher_id',
        'recipient_name',
        'period_month',
        'period_year',
        'gross_amount',
        'payout_amount',
        'payment_method',
        'status',
        'reference_code',
        'paid_by_user_id',
        'paid_at',
        'notes',
    ];

    protected $keyType = 'string';

    public $incrementing = false;

    protected $casts = [
        'gross_amount' => 'float',
        'payout_amount' => 'float',
        'period_month' => 'integer',
        'period_year' => 'integer',
        'paid_at' => 'datetime',
    ];

    public function items()
    {
        return $this->hasMany(PayoutItem::class, 'payout_id');
    }

    public function teacher()
    {
        return $this->belongsTo(Teacher::class, 'recipient_teacher_id');
    }

    public function paidBy()
    {
        return $this->belongsTo(User::class, 'paid_by_user_id');
    }

    public function department()
    {
        return $this->belongsTo(Department::class);
    }
}
