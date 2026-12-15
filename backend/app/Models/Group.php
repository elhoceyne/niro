<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Group extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    public static function tenantModuleName(?Model $model = null): ?string
    {
        return $model?->getAttribute('type') === 'dawarat' ? 'dawarat' : 'groups';
    }

    protected $fillable = [
        'annex',
        'type',
        'module',
        'capacity',
        'price_per_month',
        'percentage',
        'teacher_cut_type',
        'teacher_fixed_cut',
        'teacher_fixed_scope',
        'nb_session',
        'name',
        'current_month',
        'current_nb_session',
        'teacher_id',
        'level_id',
        'amphi_id',
        'school_id',
        'department_id',
        'billing_interval',
        'billing_interval_count',
    ];

    protected $casts = [
        'billing_interval_count' => 'integer',
    ];

    protected $keyType = 'string';
    public $incrementing = false;

    function students()
    {
        return $this->belongsToMany(
            Student::class,
            'group_student',
            'group_id',
            'student_id',
        )->withPivot([
            'first_session',
            'first_month',
            'last_session',
            'last_month',
            'nb_paid_session',
            'nb_unpaid_session',
            'nb_session',
            'status',
            'debt',
            'discount',
        ]);
    }

    function annex()
    {
        return $this->belongsTo(Annex::class,'annex','name');
    }
    function level()
    {
        return $this->belongsTo(Level::class);
    }

    function teacher()
    {
        return $this->belongsTo(Teacher::class);
    }

    function sessions()
    {
        return $this->hasMany(Session::class);
    }

    public function checkouts()
    {
        return $this->hasMany(Checkout::class);
    }
    function presences()
    {
        return $this->hasMany(Presence::class);
    }

    
    public function amphi()
    {
        return $this->belongsTo(Amphi::class);
    }
    public function photos()
    {
        return $this->morphMany(File::class, "fileable");
    }
    public function tickets()
    {
        return $this->hasMany(Ticket::class,'dawarat_id');
    }

    public function department()
    {
        return $this->belongsTo(Department::class);
    }
}
