<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected static ?string $tenantModule = 'library';

    protected $fillable = [
        'name',
        'price',
        'qte',
        'description',
        'purchase_date',
        'purchase_price',
        'level',
        'tags',
        'school_id',
        'department_id',
    ];

    protected $keyType = 'string';
    protected $casts = [
        'id' => 'string',
    ];

    public function orders(){
        return $this->belongsToMany(Order::class , 'order_product' , 'product_id', 'order_id')->withPivot('price','qte');
    }

    public function pictures(){
        return $this->morphMany(File::class , 'fileable');
    }

    public function department()
    {
        return $this->belongsTo(Department::class);
    }
}
