<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Passport\HasApiTokens;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;

#[Fillable([
    'id',
    'email',
    'firstname',
    'lastname',
    'code',
    'gender',
    'password',
    'birthplace',
    'birthdate',
])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    use HasUuids, HasFactory, Notifiable, HasApiTokens, SoftDeletes;

    protected $keyType = 'string';
    public $incrementing = false;

    /**
     * The attributes that should be cast.
     *
     * @var array<string, string>
     */
    protected $casts = [
        'email_verified_at' => 'datetime',
        'password' => 'hashed',
        'id' => 'string',
    ];
    function phone_number()
    {
        return $this->hasMany(PhoneNumber::class);
    }
    function activities()
    {
        return $this->hasMany(Activity::class)->orderBy('created_at', 'desc');
    }
    public function profile_picture()
    {
        return $this->morphOne(File::class, "fileable");
    }
    function posts()
    {
        return $this->hasMany(Post::class)->orderBy('created_at', 'desc');
    }
    function received_notifications()
    {
        return $this->hasMany(Notification::class, 'user_id')->orderBy('created_at', 'desc');
    }

    function parent()
    {
        return $this->belongsTo(User::class, 'user_id');
    }
    function transactions()
    {
        return $this->hasMany(Transaction::class)->orderBy('created_at', 'asc');
    }

    function received_messages()
    {
        return $this->hasMany(Message::class, 'to')->orderBy('created_at', 'desc');
    }
    function sent_messages()
    {
        return $this->hasMany(Message::class, 'from')->orderBy('created_at', 'desc');
    }
}
