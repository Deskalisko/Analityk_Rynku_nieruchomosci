<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UzytkownikResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'rola' => $this->rola,
            'zablokowany' => (bool) $this->zablokowany,
            'totp_enabled' => (bool) $this->totp_enabled,
            'ogloszenia_count' => $this->whenCounted('ogloszenia'),
            'ulubione_count' => $this->whenCounted('ulubione'),
            'zgloszenia_czynszu_count' => $this->whenCounted('zgloszeniaCzynszu'),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
