<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SpoldzielniaResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nazwa' => $this->nazwa,
            'skrot' => $this->skrot,
            'aktualny_czynsz_m2' => (float) $this->aktualny_czynsz_m2,
            'strona_www' => $this->strona_www,
            'ogloszenia_count' => $this->whenCounted('ogloszenia'),
            'zgloszenia_czynszu_count' => $this->whenCounted('zgloszeniaCzynszu'),
            'osiedla' => $this->whenLoaded('osiedla', function () {
                return $this->osiedla
                    ->map(fn ($osiedle) => [
                        'id' => $osiedle->id,
                        'nazwa' => $osiedle->nazwa,
                    ])
                    ->values();
            }),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
