<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Table('schedule_sessions')]
class Session extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'classroom',
        'status',
        'starts_at',
        'ends_at',
        'repeating',
        'type',
        'session_category',
        'original_date',
        'room_department_id',
        'notes',
        'group_id',
    ];

    protected $keyType = 'string';
    public $incrementing = false;

    function classroom()
    {
        return $this->belongsTo(Room::class,'name');
    }

    function group()
    {
        return $this->belongsTo(Group::class);
    }
    function exceptions()
    {
        return $this->hasMany(ExceptionSession::class);
    }

    function presences()
    {
        return $this->hasMany(Presence::class);
    }

    function sessionTeachers()
    {
        return $this->hasMany(SessionTeacher::class, 'schedule_session_id');
    }

    function teachers()
    {
        return $this->belongsToMany(Teacher::class, 'session_teachers', 'schedule_session_id', 'teacher_id')
            ->withPivot(['id', 'cut_type', 'cut_value', 'notes', 'school_id'])
            ->withTimestamps();
    }
}
