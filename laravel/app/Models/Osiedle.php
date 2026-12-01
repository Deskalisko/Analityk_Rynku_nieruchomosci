<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Osiedle extends Model
{
    protected $table = 'osiedla';

    protected $fillable = [
        'nazwa',
        'geojson',
        'srednia_cena_m2',
        'centrum_lat',
        'centrum_lon',
    ];

    protected function casts(): array
    {
        return [
            'geojson' => 'array',
            'srednia_cena_m2' => 'decimal:2',
            'centrum_lat' => 'float',
            'centrum_lon' => 'float',
        ];
    }

    public function spoldzielnie(): BelongsToMany
    {
        return $this->belongsToMany(Spoldzielnia::class, 'osiedla_spoldzielnie', 'osiedle_id', 'spoldzielnia_id')
            ->withTimestamps();
    }

    public function ogloszenia(): HasMany
    {
        return $this->hasMany(Ogloszenie::class, 'osiedle_id');
    }

    public function zgloszeniaCzynszu(): HasMany
    {
        return $this->hasMany(ZgloszenieCzynszu::class, 'osiedle_id');
    }
}
