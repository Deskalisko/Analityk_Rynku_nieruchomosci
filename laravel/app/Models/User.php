<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['name', 'email', 'password', 'rola', 'totp_secret', 'totp_enabled'])]
#[Hidden(['password', 'remember_token', 'totp_secret'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected $table = 'uzytkownicy';

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'totp_enabled' => 'boolean',
        ];
    }

    public function ogloszenia(): HasMany
    {
        return $this->hasMany(Ogloszenie::class, 'uzytkownik_id');
    }

    public function ulubioneOgloszenia(): BelongsToMany
    {
        return $this->belongsToMany(Ogloszenie::class, 'ulubione', 'uzytkownik_id', 'ogloszenie_id')
            ->withTimestamps();
    }

    public function zgloszeniaCzynszu(): HasMany
    {
        return $this->hasMany(ZgloszenieCzynszu::class, 'uzytkownik_id');
    }
}
