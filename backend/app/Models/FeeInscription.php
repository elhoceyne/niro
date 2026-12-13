<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class FeeInscription extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected $fillable = [
        'total',
        'date',
        'pay_date',
        "paid",
        'school_id',
    ];

    protected $keyType = 'string';
    public $incrementing = false;

    public function student()
    {
        return $this->belongsTo(Student::class);
    }
}
