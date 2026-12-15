<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OsiedleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nazwa' => $this->nazwa,
            'geojson' => $this->geojson,
            'srednia_cena_m2' => $this->srednia_cena_m2 !== null ? (float) $this->srednia_cena_m2 : null,
            'centrum_lat' => $this->centrum_lat !== null ? (float) $this->centrum_lat : null,
            'centrum_lon' => $this->centrum_lon !== null ? (float) $this->centrum_lon : null,
            'ogloszenia_count' => $this->whenCounted('ogloszenia'),
            'spoldzielnie_count' => $this->whenCounted('spoldzielnie'),
            'spoldzielnie' => $this->whenLoaded('spoldzielnie', function () {
                return $this->spoldzielnie
                    ->map(fn ($spoldzielnia) => [
                        'id' => $spoldzielnia->id,
                        'nazwa' => $spoldzielnia->nazwa,
                        'skrot' => $spoldzielnia->skrot,
                        'aktualny_czynsz_m2' => (float) $spoldzielnia->aktualny_czynsz_m2,
                    ])
                    ->values();
            }),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
