<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Ogloszenie;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

class AnalizaAiController extends Controller
{
    private const RAPORT_FILE = 'ai_raport.json';

    private const NAZWY_KLASTROW = [
        -1 => 'Anomalia rynkowa',
        0 => 'Ekonomiczny',
        1 => 'Standardowy',
        2 => 'Premium',
    ];

    public function przelicz(): JsonResponse
    {
        $oferty = Ogloszenie::query()
            ->with('osiedle:id,nazwa')
            ->where('aktywne', true)
            ->orderBy('id')
            ->get();

        if ($oferty->count() < 10) {
            return response()->json([
                'message' => 'Za mało aktywnych ofert do przeliczenia modeli AI (minimum 10).',
            ], 422);
        }

        $ofertyPayload = $oferty->map(fn (Ogloszenie $oferta): array => [
            'id' => $oferta->id,
            'osiedle_id' => $oferta->osiedle_id,
            'osiedle' => $oferta->osiedle?->nazwa ?? 'Nieznane',
            'metraz' => (float) $oferta->metraz,
            'cena' => (float) $oferta->cena,
            'liczba_pokoi' => (int) $oferta->liczba_pokoi,
            'czynsz' => (float) ($oferta->czynsz ?? 0),
        ])->values()->all();

        $aiBaseUrl = rtrim((string) config('services.ai.url', 'http://python:5000'), '/');

        try {
            $response = Http::timeout(60)
                ->acceptJson()
                ->post("{$aiBaseUrl}/api/ai/retrain-and-evaluate", [
                    'oferty' => $ofertyPayload,
                ]);
        } catch (ConnectionException $e) {
            return response()->json([
                'message' => 'Nie udało się połączyć z mikroserwisem AI.',
                'szczegoly' => $e->getMessage(),
            ], 503);
        }

        if ($response->failed()) {
            return response()->json([
                'message' => 'Mikroserwis AI zwrócił błąd podczas przeliczania modeli.',
                'status_ai' => $response->status(),
                'odpowiedz_ai' => $response->json() ?? $response->body(),
            ], 502);
        }

        $wynikAi = $response->json();
        $przypisania = $wynikAi['przypisania_ofert'] ?? [];

        $zaktualizowane = 0;
        DB::transaction(function () use ($przypisania, &$zaktualizowane): void {
            foreach ($przypisania as $item) {
                if (! isset($item['id'], $item['klastr_id'])) {
                    continue;
                }

                $updated = Ogloszenie::query()
                    ->whereKey((int) $item['id'])
                    ->update(['klastr_id' => (int) $item['klastr_id']]);

                $zaktualizowane += $updated;
            }
        });

        $raport = [
            'przeliczono_o' => now()->toIso8601String(),
            'zrodlo_danych' => $wynikAi['zrodlo_danych'] ?? 'laravel',
            'liczba_ofert' => (int) ($wynikAi['liczba_ofert'] ?? count($ofertyPayload)),
            'zaktualizowane_oferty' => $zaktualizowane,
            'regresja' => $wynikAi['regresja'] ?? null,
            'klastrowanie' => $wynikAi['klastrowanie'] ?? null,
            'porownanie_fcm_vs_kmeans' => $wynikAi['porownanie_fcm_vs_kmeans'] ?? null,
            'anomalie' => $wynikAi['anomalie'] ?? [],
        ];

        Storage::disk('local')->put(
            self::RAPORT_FILE,
            json_encode($raport, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE)
        );

        return response()->json([
            'message' => 'Modele AI zostały przeliczone, a segmenty ofert zapisane w bazie.',
            ...$raport,
        ]);
    }

    public function statystyki(): JsonResponse
    {
        $oferty = Ogloszenie::query()
            ->with('osiedle:id,nazwa')
            ->where('aktywne', true)
            ->orderBy('id')
            ->get();

        $zKlastrem = $oferty->whereNotNull('klastr_id')->count();
        $liczbaAnomalii = $oferty->where('klastr_id', -1)->count();

        $rozkladKlastrow = $oferty
            ->groupBy(fn (Ogloszenie $o): string => $o->klastr_id === null ? 'brak' : (string) $o->klastr_id)
            ->map(function ($grupa, string $klucz): array {
                $klastrId = $klucz === 'brak' ? null : (int) $klucz;

                return [
                    'klastr_id' => $klastrId,
                    'nazwa' => $klastrId === null
                        ? 'Nieprzypisane'
                        : (self::NAZWY_KLASTROW[$klastrId] ?? "Segment {$klastrId}"),
                    'liczba_ofert' => $grupa->count(),
                ];
            })
            ->sortBy(fn (array $item): int => $item['klastr_id'] ?? 999)
            ->values()
            ->all();

        $srednieCenyOsiedli = $oferty
            ->groupBy('osiedle_id')
            ->map(function ($grupa): array {
                $pierwsza = $grupa->first();
                $sumaCen = $grupa->sum(fn (Ogloszenie $o): float => (float) $o->cena);
                $sumaMetrazu = $grupa->sum(fn (Ogloszenie $o): float => (float) $o->metraz);
                $liczba = $grupa->count();

                return [
                    'osiedle_id' => $pierwsza->osiedle_id,
                    'nazwa' => $pierwsza->osiedle?->nazwa ?? 'Nieznane',
                    'liczba_ofert' => $liczba,
                    'srednia_cena' => $liczba > 0 ? round($sumaCen / $liczba, 2) : 0.0,
                    'srednia_cena_m2' => $sumaMetrazu > 0 ? round($sumaCen / $sumaMetrazu, 2) : 0.0,
                ];
            })
            ->sortByDesc('srednia_cena_m2')
            ->values()
            ->all();

        $anomalieWBazie = $oferty
            ->where('klastr_id', -1)
            ->take(30)
            ->map(function (Ogloszenie $o): array {
                $metraz = (float) $o->metraz;
                $cena = (float) $o->cena;

                return [
                    'id' => $o->id,
                    'tytul' => $o->tytul,
                    'osiedle' => $o->osiedle?->nazwa,
                    'cena' => $cena,
                    'metraz' => $metraz,
                    'cena_m2' => $metraz > 0 ? round($cena / $metraz, 2) : 0.0,
                    'liczba_pokoi' => (int) $o->liczba_pokoi,
                    'czynsz' => (float) ($o->czynsz ?? 0),
                ];
            })
            ->values()
            ->all();

        $ostatniePrzeliczenie = null;
        $czyPrzeliczono = false;

        if (Storage::disk('local')->exists(self::RAPORT_FILE)) {
            $decoded = json_decode((string) Storage::disk('local')->get(self::RAPORT_FILE), true);
            if (is_array($decoded)) {
                $ostatniePrzeliczenie = $decoded;
                $czyPrzeliczono = true;
            }
        }

        return response()->json([
            'czy_przeliczono' => $czyPrzeliczono,
            'baza' => [
                'liczba_ofert_aktywnych' => $oferty->count(),
                'liczba_ofert_z_klastrem' => $zKlastrem,
                'liczba_anomalii' => $liczbaAnomalii,
                'rozklad_klastrow' => $rozkladKlastrow,
                'srednie_ceny_osiedli' => $srednieCenyOsiedli,
                'anomalie_w_bazie' => $anomalieWBazie,
            ],
            'ostatnie_przeliczenie' => $ostatniePrzeliczenie,
        ]);
    }
}
