<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Annex extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
    ];

    function groups()
    {
        return $this->hasMany(Group::class,'name');
    }
}
