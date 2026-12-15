<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;

use Illuminate\Database\Eloquent\Builder;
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
        return $this->hasOne(Wallet::class)->withDefault(['balance' => 0, 'auto_checkout' => true]);
    }

    public function wallets()
    {
        return $this->hasMany(Wallet::class);
    }

    public function walletForSchool(?string $schoolId): ?Wallet
    {
        if (! $schoolId) {
            return $this->wallets()->first();
        }

        return $this->wallets()->where('school_id', $schoolId)->first();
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
            ->withPivot(['department_id', 'level_id', 'role', 'percentage', 'is_default'])
            ->withTimestamps();
    }

    public function scopeForSchool(Builder $query, string $schoolId, ?string $departmentId = null): Builder
    {
        return $query->where(function (Builder $sub) use ($schoolId, $departmentId): void {
            $sub->where('users.school_id', $schoolId);
            if ($departmentId !== null) {
                $sub->where(function (Builder $d) use ($departmentId): void {
                    $d->where('users.department_id', $departmentId)->orWhereNull('users.department_id');
                });
            }
        })->orWhereExists(function ($pivot) use ($schoolId, $departmentId): void {
            $pivot->selectRaw('1')
                ->from('school_user')
                ->whereColumn('school_user.user_id', 'users.id')
                ->where('school_user.school_id', $schoolId);
            if ($departmentId !== null) {
                $pivot->where(function ($d) use ($departmentId): void {
                    $d->where('school_user.department_id', $departmentId)->orWhereNull('school_user.department_id');
                });
            }
        });
    }

    public function belongsToSchool(string $schoolId): bool
    {
        if ((string) $this->school_id === (string) $schoolId) {
            return true;
        }

        return $this->schools()->where('schools.id', $schoolId)->exists();
    }

    public function ownedSchools()
    {
        return $this->hasMany(School::class, 'owner_id');
    }
}
