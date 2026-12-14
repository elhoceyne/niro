<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Level extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected static ?string $tenantModule = 'groups';

    protected $fillable = [
        'education',
        'specialty',
        'year',
        'school_id',
        'department_id',
    ];

    protected $keyType = 'string';
    public $incrementing = false;

    function students()
    {
        return $this->hasMany(Student::class);
    }
    function groups()
    {
        return $this->hasMany(Group::class);
    }

    public function department()
    {
        return $this->belongsTo(Department::class);
    }
}
