<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SessionTeacher extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected $table = 'session_teachers';

    protected $fillable = [
        'school_id',
        'schedule_session_id',
        'teacher_id',
        'cut_type',
        'cut_value',
        'notes',
    ];

    protected $keyType = 'string';

    public $incrementing = false;

    protected $casts = [
        'cut_value' => 'float',
    ];

    public function session()
    {
        return $this->belongsTo(Session::class, 'schedule_session_id');
    }

    public function teacher()
    {
        return $this->belongsTo(Teacher::class, 'teacher_id');
    }
}
