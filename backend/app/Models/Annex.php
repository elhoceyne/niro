<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Annex extends Model
{
    use HasFactory;

    protected $primaryKey = 'annex';
    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'annex',
    ];

    function groups()
    {
        return $this->hasMany(Group::class, 'annex');
    }
}
