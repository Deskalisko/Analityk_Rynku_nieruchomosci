<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ZgloszenieCzynszuResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'uzytkownik_id' => $this->uzytkownik_id,
            'spoldzielnia_id' => $this->spoldzielnia_id,
            'osiedle_id' => $this->osiedle_id,
            'nowa_stawka' => (float) $this->nowa_stawka,
            'status' => $this->status,
            'komentarz' => $this->komentarz,
            'data_zgloszenia' => $this->data_zgloszenia?->toIso8601String(),
            'uzytkownik' => $this->whenLoaded('uzytkownik', function () {
                return [
                    'id' => $this->uzytkownik->id,
                    'name' => $this->uzytkownik->name,
                    'email' => $this->uzytkownik->email,
                ];
            }),
            'spoldzielnia' => $this->whenLoaded('spoldzielnia', function () {
                return [
                    'id' => $this->spoldzielnia->id,
                    'nazwa' => $this->spoldzielnia->nazwa,
                    'skrot' => $this->spoldzielnia->skrot,
                    'aktualny_czynsz_m2' => (float) $this->spoldzielnia->aktualny_czynsz_m2,
                ];
            }),
            'osiedle' => $this->whenLoaded('osiedle', function () {
                return [
                    'id' => $this->osiedle->id,
                    'nazwa' => $this->osiedle->nazwa,
                ];
            }),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
