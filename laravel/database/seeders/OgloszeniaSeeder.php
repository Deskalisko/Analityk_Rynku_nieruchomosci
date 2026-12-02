<?php

namespace Database\Seeders;

use App\Models\Ogloszenie;
use App\Models\Osiedle;
use App\Models\Spoldzielnia;
use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

class OgloszeniaSeeder extends Seeder
{
    public function run(): void
    {
        $path = database_path('seeders/data/ogloszenia_rzeszow.json');
        if (! file_exists($path)) {
            throw new RuntimeException("Brak pliku z ofertami: {$path}");
        }

        if (Ogloszenie::exists()) {
            return;
        }

        $oferty = json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
        $osiedlaByName = Osiedle::pluck('id', 'nazwa');
        $spoldzielnieBySkrot = Spoldzielnia::pluck('id', 'skrot');
        $userIds = User::where('rola', 'user')->pluck('id')->values()->all();

        if (empty($userIds)) {
            $userIds = User::pluck('id')->values()->all();
        }

        $now = now();
        $rows = [];
        $userCount = count($userIds);

        foreach ($oferty as $index => $oferta) {
            $osiedleId = $osiedlaByName->get($oferta['osiedle']);
            if (! $osiedleId) {
                continue;
            }

            $rows[] = [
                'uzytkownik_id' => $userIds[$index % $userCount],
                'osiedle_id' => $osiedleId,
                'spoldzielnia_id' => ! empty($oferta['spoldzielnia']) ? $spoldzielnieBySkrot->get($oferta['spoldzielnia']) : null,
                'tytul' => $oferta['tytul'],
                'opis' => $oferta['opis'] ?? null,
                'cena' => $oferta['cena'],
                'sugerowana_cena_ai' => $oferta['sugerowana_cena_ai'] ?? null,
                'metraz' => $oferta['metraz'],
                'liczba_pokoi' => $oferta['liczba_pokoi'],
                'czynsz' => $oferta['czynsz'] ?? null,
                'pietro' => $oferta['pietro'] ?? null,
                'rok_budowy' => $oferta['rok_budowy'] ?? null,
                'lat' => $oferta['lat'],
                'lon' => $oferta['lon'],
                'klastr_id' => $oferta['klastr_id'] ?? null,
                'obrazek' => $oferta['obrazek'] ?? null,
                'aktywne' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        foreach (array_chunk($rows, 200) as $chunk) {
            Ogloszenie::insert($chunk);
        }
    }
}
