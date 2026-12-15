<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class OgloszenieResource extends JsonResource
{
    private const NAZWY_KLASTROW = [
        -1 => 'Anomalia rynkowa',
        0 => 'Ekonomiczny',
        1 => 'Standardowy',
        2 => 'Premium',
    ];

    public function toArray(Request $request): array
    {
        $obrazekUrl = null;
        if ($this->obrazek !== null && $this->obrazek !== '') {
            $obrazekUrl = str_starts_with($this->obrazek, 'http://') || str_starts_with($this->obrazek, 'https://')
                ? $this->obrazek
                : Storage::disk('public')->url($this->obrazek);
        }

        $metraz = (float) $this->metraz;
        $cena = (float) $this->cena;

        return [
            'id' => $this->id,
            'uzytkownik_id' => $this->uzytkownik_id,
            'osiedle_id' => $this->osiedle_id,
            'spoldzielnia_id' => $this->spoldzielnia_id,
            'tytul' => $this->tytul,
            'opis' => $this->opis,
            'cena' => $cena,
            'sugerowana_cena_ai' => $this->sugerowana_cena_ai !== null ? (float) $this->sugerowana_cena_ai : null,
            'metraz' => $metraz,
            'cena_m2' => $metraz > 0 ? round($cena / $metraz, 2) : null,
            'liczba_pokoi' => (int) $this->liczba_pokoi,
            'czynsz' => $this->czynsz !== null ? (float) $this->czynsz : null,
            'pietro' => $this->pietro !== null ? (int) $this->pietro : null,
            'rok_budowy' => $this->rok_budowy !== null ? (int) $this->rok_budowy : null,
            'lat' => (float) $this->lat,
            'lon' => (float) $this->lon,
            'klastr_id' => $this->klastr_id !== null ? (int) $this->klastr_id : null,
            'nazwa_klastra' => $this->klastr_id !== null
                ? (self::NAZWY_KLASTROW[(int) $this->klastr_id] ?? "Segment {$this->klastr_id}")
                : null,
            'obrazek' => $this->obrazek,
            'obrazek_url' => $obrazekUrl,
            'aktywne' => (bool) $this->aktywne,
            'uzytkownik' => $this->whenLoaded('uzytkownik', function () {
                if ($this->uzytkownik === null) {
                    return null;
                }

                return [
                    'id' => $this->uzytkownik->id,
                    'name' => $this->uzytkownik->name,
                ];
            }),
            'osiedle' => $this->whenLoaded('osiedle', function () {
                if ($this->osiedle === null) {
                    return null;
                }

                return [
                    'id' => $this->osiedle->id,
                    'nazwa' => $this->osiedle->nazwa,
                    'srednia_cena_m2' => $this->osiedle->srednia_cena_m2 !== null
                        ? (float) $this->osiedle->srednia_cena_m2
                        : null,
                ];
            }),
            'spoldzielnia' => $this->whenLoaded('spoldzielnia', function () {
                if ($this->spoldzielnia === null) {
                    return null;
                }

                return [
                    'id' => $this->spoldzielnia->id,
                    'nazwa' => $this->spoldzielnia->nazwa,
                    'skrot' => $this->spoldzielnia->skrot,
                    'aktualny_czynsz_m2' => (float) $this->spoldzielnia->aktualny_czynsz_m2,
                ];
            }),
            'fcm' => $this->when(
                array_key_exists('fcm_analiza', $this->resource->getAttributes()),
                fn () => $this->resource->getAttributes()['fcm_analiza']
            ),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
