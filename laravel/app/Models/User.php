<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $table = 'uzytkownicy';

    protected $fillable = [
        'name',
        'email',
        'password',
        'rola',
        'totp_secret',
        'totp_enabled',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'totp_secret',
    ];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'totp_enabled' => 'boolean',
        ];
    }

    public function isAdmin(): bool
    {
        return $this->rola === 'admin';
    }

    public function ogloszenia(): HasMany
    {
        return $this->hasMany(Ogloszenie::class, 'uzytkownik_id');
    }

    public function ulubione(): HasMany
    {
        return $this->hasMany(Ulubione::class, 'uzytkownik_id');
    }
}