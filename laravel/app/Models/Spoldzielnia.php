<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Spoldzielnia extends Model
{
    protected $table = 'spoldzielnie';

    protected $fillable = [
        'nazwa',
        'skrot',
        'aktualny_czynsz_m2',
        'strona_www',
    ];

    protected function casts(): array
    {
        return [
            'aktualny_czynsz_m2' => 'decimal:2',
        ];
    }

    public function osiedla(): BelongsToMany
    {
        return $this->belongsToMany(Osiedle::class, 'osiedla_spoldzielnie', 'spoldzielnia_id', 'osiedle_id')
            ->withTimestamps();
    }

    public function ogloszenia(): HasMany
    {
        return $this->hasMany(Ogloszenie::class, 'spoldzielnia_id');
    }

    public function zgloszeniaCzynszu(): HasMany
    {
        return $this->hasMany(ZgloszenieCzynszu::class, 'spoldzielnia_id');
    }
}
