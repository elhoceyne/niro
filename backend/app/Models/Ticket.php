<?php

namespace App\Models;


use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Ticket extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'id',
        'row',
        'seat',
        'seat_key',
        'seat_label',
        'level_name',
        'section_name',
        'title',
        'date',
        'price',
        'status',
        'location',
        'discount',
        'school_id',
    ];

    protected $keyType = 'string';
    public $incrementing = false;

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var array<int, string>
     */
    protected $hidden = [

        'created_at',
    ];

    /**
     * The attributes that should be cast.
     *
     * @var array<string, string>
     */

    public function student()
    {
        return $this->belongsTo(Student::class);
    }
    public function dawarat()
    {
        return $this->belongsTo(Group::class,'dawarat_id');
    }
}
