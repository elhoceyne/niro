<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Relations\Pivot;

class SchoolUser extends Pivot
{
    use HasUuids;

    protected $table = 'school_user';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'school_id',
        'user_id',
        'department_id',
        'level_id',
        'role',
        'percentage',
        'is_default',
    ];
}
