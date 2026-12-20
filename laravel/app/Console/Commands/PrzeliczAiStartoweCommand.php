<?php

namespace App\Console\Commands;

use App\Http\Controllers\Api\AnalizaAiController;
use App\Models\Ogloszenie;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;
use Throwable;

class PrzeliczAiStartoweCommand extends Command
{
    protected $signature = 'ai:przelicz-startowe {--wait=30 : Maksymalny czas oczekiwania na serwis AI w sekundach}';

    protected $description = 'Jednorazowo przelicza modele AI i uzupełnia klastr_id dla świeżej bazy';

    public function handle(): int
    {
        if (Ogloszenie::query()->where('aktywne', true)->whereNotNull('klastr_id')->exists()) {
            $this->info('Klastry AI są już uzupełnione — pomijam przeliczenie startowe.');

            return self::SUCCESS;
        }

        if (Ogloszenie::query()->where('aktywne', true)->count() < 10) {
            $this->info('Za mało aktywnych ofert do przeliczenia startowego.');

            return self::SUCCESS;
        }

        $aiBaseUrl = rtrim((string) config('services.ai.url', 'http://python:5000'), '/');
        $waitSeconds = max(0, (int) $this->option('wait'));
        $deadline = time() + $waitSeconds;
        $ready = false;

        do {
            try {
                $response = Http::timeout(3)->acceptJson()->get("{$aiBaseUrl}/health");
                if ($response->successful()) {
                    $ready = true;
                    break;
                }
            } catch (Throwable) {
                // Czekamy, az kontener Flask skonczy startowac.
            }

            if (time() < $deadline) {
                sleep(2);
            }
        } while (time() < $deadline);

        if (! $ready) {
            $this->warn('Serwis AI nie odpowiedział w wyznaczonym czasie — pomijam przeliczenie startowe.');

            return self::SUCCESS;
        }

        $result = app(AnalizaAiController::class)->przelicz();
        if ($result->getStatusCode() === 200) {
            $data = $result->getData(true);
            $count = (int) ($data['zaktualizowane_oferty'] ?? 0);
            $this->info("Przeliczenie startowe AI zakończone. Zaktualizowano ofert: {$count}.");

            return self::SUCCESS;
        }

        $this->warn("Przeliczenie startowe AI nie powiodło się (HTTP {$result->getStatusCode()}).");

        return self::SUCCESS;
    }
}
