<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;

class AiWycenaService
{
    public function wycen(
        float $metraz,
        int $liczbaPokoi,
        string $osiedleNazwa,
        ?float $czynsz = null,
        ?string $model = null,
        int $timeout = 10
    ): array {
        $payload = [
            'metraz' => $metraz,
            'liczba_pokoi' => $liczbaPokoi,
            'osiedle' => $osiedleNazwa,
        ];

        if ($czynsz !== null) {
            $payload['czynsz'] = $czynsz;
        }

        if ($model !== null && $model !== '') {
            $payload['model'] = $model;
        }

        $response = Http::timeout($timeout)
            ->acceptJson()
            ->post($this->aiBaseUrl() . '/api/ai/predict-price', $payload);

        $json = $response->json();

        return [
            'ok' => $response->successful() && is_array($json),
            'status' => $response->status(),
            'data' => $response->successful() && is_array($json) ? $json : null,
            'raw' => $json ?? $response->body(),
        ];
    }

    public function wycenBezpiecznie(
        float $metraz,
        int $liczbaPokoi,
        string $osiedleNazwa,
        ?float $czynsz = null
    ): ?array {
        try {
            $wynik = $this->wycen($metraz, $liczbaPokoi, $osiedleNazwa, $czynsz, null, 5);

            return $wynik['ok'] ? $wynik['data'] : null;
        } catch (\Throwable) {
            return null;
        }
    }

    public function przypiszKlasterBezpiecznie(
        float $metraz,
        float $cena,
        int $liczbaPokoi,
        ?float $czynsz = null
    ): ?array {
        $payload = [
            'metraz' => $metraz,
            'cena' => $cena,
            'liczba_pokoi' => $liczbaPokoi,
        ];

        if ($czynsz !== null) {
            $payload['czynsz'] = $czynsz;
        }

        try {
            $response = Http::timeout(5)
                ->acceptJson()
                ->post($this->aiBaseUrl() . '/api/ai/assign-cluster', $payload);

            if ($response->failed()) {
                return null;
            }

            $json = $response->json();
            if (! is_array($json)) {
                return null;
            }

            return [
                'klastr_id' => $json['klastr_id'] ?? null,
                'nazwa_klastra' => $json['nazwa_klastra'] ?? null,
                'czy_anomalia' => $json['czy_anomalia'] ?? false,
                'czy_graniczna' => $json['czy_graniczna'] ?? false,
                'pewnosc_fcm' => $json['pewnosc_fcm'] ?? null,
                'przynaleznosci' => $json['przynaleznosci'] ?? null,
                'przynaleznosci_proc' => $json['przynaleznosci_proc'] ?? null,
            ];
        } catch (\Throwable) {
            return null;
        }
    }

    private function aiBaseUrl(): string
    {
        return rtrim((string) config('services.ai.url', 'http://python:5000'), '/');
    }
}
