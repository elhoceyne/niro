<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\DB;

class Exam extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected static ?string $tenantModule = 'exams';

    protected $fillable = [
        'title',
        'duration',
        'nb_question',
        'status',
        'date',
        'school_id',
        'department_id',
        'course_id',
        'exam_format',
    ];

    protected $keyType = 'string';
    public $incrementing = false;

    public function teacher()
    {
        return $this->belongsTo(Teacher::class);
    }
    public function questions()
    {
        return $this->hasMany(Question::class);
    }
    public function answers()
    {
        return $this->hasMany(Answer::class)
            ->with('question')
            ->orderBy("student_id");
    }

    public function students()
    {
        return $this->belongsToMany(Student::class, 'answers')->distinct('id');
    }

    public function department()
    {
        return $this->belongsTo(Department::class);
    }

    public function course()
    {
        return $this->belongsTo(Course::class);
    }
}
