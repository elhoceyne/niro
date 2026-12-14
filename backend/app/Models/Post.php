<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Post extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected static ?string $tenantModule = 'news';

    protected $fillable = [
        'title',
        'content',
        'school_id',
        'department_id',
    ];

    protected $keyType = 'string';
    public $incrementing = false;



    public function user()
    {
        return $this->belongsTo(User::class);
    }
    public function photos()
    {
        return $this->morphMany(File::class, "fileable");
    }

    public function department()
    {
        return $this->belongsTo(Department::class);
    }
}
