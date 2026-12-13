<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Passport\HasApiTokens;

#[Fillable([
    'id',
    'email',
    'firstname',
    'lastname',
    'code',
    'gender',
    'address',
    'password',
    'birthplace',
    'birthdate',
    'role',
    'school_id',
    'department_id',
])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    use HasApiTokens, HasFactory, HasUuids, Notifiable, SoftDeletes;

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

    public function phone_numbers()
    {
        return $this->hasMany(PhoneNumber::class);
    }

    public function activities()
    {
        return $this->hasMany(Activity::class)->orderBy('created_at', 'desc');
    }

    public function profile_picture()
    {
        return $this->morphOne(File::class, 'fileable');
    }

    public function posts()
    {
        return $this->hasMany(Post::class)->orderBy('created_at', 'desc');
    }

    public function received_notifications()
    {
        return $this->hasMany(Notification::class, 'user_id')->orderBy('created_at', 'desc');
    }

    public function parent()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function transactions()
    {
        return $this->hasMany(Transaction::class)->orderBy('created_at', 'asc');
    }

    public function received_messages()
    {
        return $this->hasMany(Message::class, 'to')->orderBy('created_at', 'desc');
    }

    public function sent_messages()
    {
        return $this->hasMany(Message::class, 'from')->orderBy('created_at', 'desc');
    }

    public function receipts()
    {
        return $this->hasMany(Receipt::class);
    }

    public function student()
    {
        return $this->hasOne(Student::class);
    }

    public function teacher()
    {
        return $this->hasOne(Teacher::class);
    }

    public function supervisor()
    {
        return $this->hasOne(Supervisor::class);
    }

    public function expenses()
    {
        return $this->hasMany(Expense::class);
    }

    public function employee_receipts()
    {
        return $this->hasMany(Receipt::class, 'employee_id');
    }

    public function inscription_fees()
    {
        return $this->hasMany(FeeInscription::class, 'user_id');
    }

    public function address()
    {
        return $this->hasOne(Address::class);
    }

    public function client()
    {
        return $this->hasOne(Client::class);
    }

    public function permissions()
    {
        return $this->hasMany(Permission::class, 'user_id');
    }

    public function wallet()
    {
        return $this->hasOne(Wallet::class)->withDefault(['balance' => 0]);
    }

    public function school()
    {
        return $this->belongsTo(School::class);
    }

    public function department()
    {
        return $this->belongsTo(Department::class);
    }

    public function schools()
    {
        return $this->belongsToMany(School::class, 'school_user')
            ->using(SchoolUser::class)
            ->withPivot(['department_id', 'role', 'is_default'])
            ->withTimestamps();
    }

    public function ownedSchools()
    {
        return $this->hasMany(School::class, 'owner_id');
    }
}
