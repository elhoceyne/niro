<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Checkout extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected $fillable = [
        'month',
        'status',
        'price',
        'discount',
        'discount_bearer',
        'discount_reason',
        'exclusion_status',
        'paid_price',
        'nb_session',
        'pay_date',
        'teacher_percentage',
        'teacher_cut_type',
        'teacher_fixed_cut',
        'payment_method',
        'notes',
        'school_id',
        'student_id',
        'group_id',
    ];

    protected $keyType = 'string';
    public $incrementing = false;
    
    public function group()
    {
        return $this->belongsTo(Group::class);
    }

    public function student()
    {
        return $this->belongsTo(Student::class);
    }
    
}
