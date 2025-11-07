<?php
namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;
use Illuminate\Notifications\Notifiable;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name','email','password','phone','avatar','role','status'
    ];

    protected $hidden = [
        'password','remember_token'
    ];

    // Mutator: auto-hash password saat diisi via model
    public function setPasswordAttribute($value)
    {
        if ($value) {
            $this->attributes['password'] = \Illuminate\Support\Facades\Hash::needsRehash($value)
                ? \Illuminate\Support\Facades\Hash::make($value)
                : $value;
        }
    }

    // helper role
    public function isAdmin() { return $this->role === 'admin'; }
    public function isManager() { return $this->role === 'manager'; }
    public function isStaff() { return $this->role === 'staff'; }
}
