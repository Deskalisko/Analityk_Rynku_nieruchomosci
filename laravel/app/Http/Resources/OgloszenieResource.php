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
        $obrazekUrl = $this->resolveObrazekUrl($this->obrazek);

        $galeriaRaw = is_array($this->galeria) ? $this->galeria : [];
        $galeriaUrls = [];
        $seenUrls = [];

        if ($obrazekUrl !== null) {
            $galeriaUrls[] = $obrazekUrl;
            $seenUrls[$obrazekUrl] = true;
        }

        foreach ($galeriaRaw as $item) {
            if (! is_string($item)) {
                continue;
            }
            $resolved = $this->resolveObrazekUrl($item);
            if ($resolved !== null && ! isset($seenUrls[$resolved])) {
                $seenUrls[$resolved] = true;
                $galeriaUrls[] = $resolved;
            }
        }

        $pokazKontakt = $this->relationLoaded('uzytkownik')
            && $this->uzytkownik !== null
            && (
                array_key_exists('email', $this->uzytkownik->getAttributes())
                || array_key_exists('telefon', $this->uzytkownik->getAttributes())
            );

        $metraz = (float) $this->metraz;
        $cena = (float) $this->cena;

        return [
            'id' => $this->id,
            'uzytkownik_id' => $this->uzytkownik_id,
            'osiedle_id' => $this->osiedle_id,
            'spoldzielnia_id' => $this->spoldzielnia_id,
            'tytul' => $this->tytul,
            'opis' => $this->opis,
            'telefon_kontaktowy' => $this->when($pokazKontakt, $this->telefon_kontaktowy),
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
            'galeria' => $galeriaRaw,
            'galeria_urls' => $galeriaUrls,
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
            'kontakt' => $this->when(
                $pokazKontakt,
                fn () => [
                    'imie' => $this->uzytkownik->name,
                    'telefon' => $this->telefon_kontaktowy ?: $this->uzytkownik->telefon,
                    'email' => $this->uzytkownik->email,
                ]
            ),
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

    private function resolveObrazekUrl(?string $sciezka): ?string
    {
        if ($sciezka === null) {
            return null;
        }

        $trimmed = trim($sciezka);
        if ($trimmed === '') {
            return null;
        }

        if (str_starts_with($trimmed, 'http://') || str_starts_with($trimmed, 'https://')) {
            return $trimmed;
        }

        return Storage::disk('public')->url($trimmed);
    }
}
