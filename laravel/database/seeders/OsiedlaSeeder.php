<?php

namespace Database\Seeders;

use App\Models\Osiedle;
use Illuminate\Database\Seeder;
use RuntimeException;

class OsiedlaSeeder extends Seeder
{
    public function run(): void
    {
        $path = database_path('seeders/data/rzeszow_osiedla.geojson');
        if (! file_exists($path)) {
            throw new RuntimeException("Brak pliku GeoJSON: {$path}");
        }

        $geojson = json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);

        foreach ($geojson['features'] ?? [] as $feature) {
            $props = $feature['properties'];

            Osiedle::updateOrCreate(
                ['nazwa' => $props['nazwa']],
                [
                    'geojson' => $feature['geometry'],
                    'srednia_cena_m2' => $props['srednia_cena_m2'] ?? null,
                    'centrum_lat' => $props['centrum_lat'] ?? null,
                    'centrum_lon' => $props['centrum_lon'] ?? null,
                ]
            );
        }
    }
}
