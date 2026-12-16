<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\WycenaRequest;
use App\Models\Osiedle;
use App\Services\AiWycenaService;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;

class WycenaController extends Controller
{
    public function __construct(
        private readonly AiWycenaService $aiWycena
    ) {}

    public function wycen(WycenaRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $osiedle = ! empty($validated['osiedle_id'])
            ? Osiedle::findOrFail($validated['osiedle_id'])
            : Osiedle::where('nazwa', $validated['osiedle'])->firstOrFail();

        $czynsz = array_key_exists('czynsz', $validated) && $validated['czynsz'] !== null
            ? (float) $validated['czynsz']
            : null;

        try {
            $wynik = $this->aiWycena->wycen(
                metraz: (float) $validated['metraz'],
                liczbaPokoi: (int) $validated['liczba_pokoi'],
                osiedleNazwa: $osiedle->nazwa,
                czynsz: $czynsz,
                model: $validated['model'] ?? null,
            );
        } catch (ConnectionException $e) {
            return response()->json([
                'message' => 'Nie udało się połączyć z mikroserwisem AI.',
                'szczegoly' => $e->getMessage(),
            ], 503);
        }

        if (! $wynik['ok']) {
            return response()->json([
                'message' => 'Mikroserwis AI zwrócił błąd podczas wyceny mieszkania.',
                'status_ai' => $wynik['status'],
                'odpowiedz_ai' => $wynik['raw'],
            ], 502);
        }

        $ai = $wynik['data'];
        $cenaM2 = isset($ai['cena_m2']) ? (float) $ai['cena_m2'] : null;
        $sredniaOsiedla = $osiedle->srednia_cena_m2 !== null ? (float) $osiedle->srednia_cena_m2 : null;

        $roznicaCenaM2 = null;
        $roznicaProc = null;
        if ($cenaM2 !== null && $sredniaOsiedla !== null && $sredniaOsiedla > 0) {
            $roznicaCenaM2 = round($cenaM2 - $sredniaOsiedla, 2);
            $roznicaProc = round(($roznicaCenaM2 / $sredniaOsiedla) * 100, 2);
        }

        return response()->json([
            'sugerowana_cena' => $ai['sugerowana_cena'] ?? null,
            'cena_m2' => $cenaM2,
            'model' => $ai['model'] ?? null,
            'best_model' => $ai['best_model'] ?? null,
            'mae' => $ai['mae'] ?? null,
            'rmse' => $ai['rmse'] ?? null,
            'porownanie_modeli' => $ai['porownanie_modeli'] ?? null,
            'osiedle' => [
                'id' => $osiedle->id,
                'nazwa' => $osiedle->nazwa,
                'srednia_cena_m2' => $sredniaOsiedla,
            ],
            'porownanie_z_osiedlem' => [
                'srednia_cena_m2_osiedla' => $sredniaOsiedla,
                'roznica_cena_m2' => $roznicaCenaM2,
                'roznica_proc' => $roznicaProc,
            ],
            'dane_wejsciowe' => $ai['dane_wejsciowe'] ?? null,
        ]);
    }
}
