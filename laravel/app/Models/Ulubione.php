<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Ulubione extends Model
{
    protected $table = 'ulubione';

    protected $fillable = [
        'uzytkownik_id',
        'ogloszenie_id',
    ];

    public function uzytkownik(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uzytkownik_id');
    }

    public function ogloszenie(): BelongsTo
    {
        return $this->belongsTo(Ogloszenie::class, 'ogloszenie_id');
    }
}
