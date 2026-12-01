<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ZgloszenieCzynszu extends Model
{
    protected $table = 'zgloszenia_czynszu';

    protected $fillable = [
        'uzytkownik_id',
        'spoldzielnia_id',
        'osiedle_id',
        'nowa_stawka',
        'status',
        'komentarz',
        'data_zgloszenia',
    ];

    protected function casts(): array
    {
        return [
            'nowa_stawka' => 'decimal:2',
            'data_zgloszenia' => 'datetime',
        ];
    }

    public function uzytkownik(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uzytkownik_id');
    }

    public function spoldzielnia(): BelongsTo
    {
        return $this->belongsTo(Spoldzielnia::class, 'spoldzielnia_id');
    }

    public function osiedle(): BelongsTo
    {
        return $this->belongsTo(Osiedle::class, 'osiedle_id');
    }
}
