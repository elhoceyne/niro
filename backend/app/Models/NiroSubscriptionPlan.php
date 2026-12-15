<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class NiroSubscriptionPlan extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id',
        'code',
        'name',
        'description',
        'monthly_price',
        'annual_price',
        'annual_discount_percent',
        'max_departments',
        'max_students',
        'max_groups',
        'max_products',
        'max_dawarat',
        'features',
        'is_active',
        'sort_order',
    ];

    protected $casts = [
        'monthly_price' => 'integer',
        'annual_price' => 'integer',
        'annual_discount_percent' => 'integer',
        'max_departments' => 'integer',
        'max_students' => 'integer',
        'max_groups' => 'integer',
        'max_products' => 'integer',
        'max_dawarat' => 'integer',
        'features' => 'array',
        'is_active' => 'boolean',
        'sort_order' => 'integer',
    ];
}
