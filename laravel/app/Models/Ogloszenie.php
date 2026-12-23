<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Ogloszenie extends Model
{
    protected $table = 'ogloszenia';

    protected $fillable = [
        'uzytkownik_id',
        'osiedle_id',
        'spoldzielnia_id',
        'tytul',
        'opis',
        'telefon_kontaktowy',
        'cena',
        'sugerowana_cena_ai',
        'metraz',
        'liczba_pokoi',
        'czynsz',
        'pietro',
        'rok_budowy',
        'lat',
        'lon',
        'klastr_id',
        'obrazek',
        'galeria',
        'aktywne',
    ];

    protected function casts(): array
    {
        return [
            'cena' => 'decimal:2',
            'sugerowana_cena_ai' => 'decimal:2',
            'metraz' => 'decimal:2',
            'liczba_pokoi' => 'integer',
            'czynsz' => 'decimal:2',
            'pietro' => 'integer',
            'rok_budowy' => 'integer',
            'lat' => 'float',
            'lon' => 'float',
            'klastr_id' => 'integer',
            'galeria' => 'array',
            'aktywne' => 'boolean',
        ];
    }

    public function uzytkownik(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uzytkownik_id');
    }

    public function osiedle(): BelongsTo
    {
        return $this->belongsTo(Osiedle::class, 'osiedle_id');
    }

    public function spoldzielnia(): BelongsTo
    {
        return $this->belongsTo(Spoldzielnia::class, 'spoldzielnia_id');
    }

    public function ulubionePrzez(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'ulubione', 'ogloszenie_id', 'uzytkownik_id')
            ->withTimestamps();
    }
}
