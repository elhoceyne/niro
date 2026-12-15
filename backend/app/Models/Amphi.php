<?php

namespace App\Models;


use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Amphi extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected static ?string $tenantModule = 'dawarat';

    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'id',
        'capacity',
        'location',
        'name',
        'venue_type',
        'nb_columns',
        'nb_rows',
        'layout_json',
        'school_id',
        'department_id',
    ];

    protected $keyType = 'string';
    public $incrementing = false;

    protected $casts = [
        'capacity' => 'integer',
        'nb_columns' => 'integer',
        'nb_rows' => 'integer',
        'layout_json' => 'array',
    ];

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

    function dawarat()
    {
        return $this->hasMany(group::class);
    }
    function sections()
    {
        return $this->hasMany(Section::class);
    }

    public function department()
    {
        return $this->belongsTo(Department::class);
    }
}
