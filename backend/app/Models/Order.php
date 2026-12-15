<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Order extends Model
{
    use BelongsToTenant, HasFactory, HasUuids;

    protected $fillable = [
        'status',
        'total',
        'school_id',
    ];

    protected $keyType = 'string';
    protected $casts = [
        'id' => 'string',
    ];

    public function client(){
        return $this->belongsTo(Client::class);
    }

    public function user(){
        return $this->belongsTo(Client::class);
    }

    public function products(){
        return $this->belongsToMany(Product::class , 'order_product' , 'order_id','product_id' )
            ->withPivot('price', 'qte', 'author_cut_type', 'author_cut_value', 'author_cut_amount');
    }

    public function receipt(){
        return $this->belongsTo(Receipt::class);
    }
}
