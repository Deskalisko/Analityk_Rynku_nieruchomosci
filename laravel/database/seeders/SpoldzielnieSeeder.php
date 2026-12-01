<?php

namespace Database\Seeders;

use App\Models\Osiedle;
use App\Models\Spoldzielnia;
use Illuminate\Database\Seeder;
use RuntimeException;

class SpoldzielnieSeeder extends Seeder
{
    public function run(): void
    {
        $path = database_path('seeders/data/spoldzielnie.json');
        if (! file_exists($path)) {
            throw new RuntimeException("Brak pliku spółdzielni: {$path}");
        }

        $items = json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
        $osiedlaByName = Osiedle::pluck('id', 'nazwa');

        foreach ($items as $item) {
            $spoldzielnia = Spoldzielnia::updateOrCreate(
                ['nazwa' => $item['nazwa']],
                [
                    'skrot' => $item['skrot'] ?? null,
                    'aktualny_czynsz_m2' => $item['aktualny_czynsz_m2'],
                    'strona_www' => $item['strona_www'] ?? null,
                ]
            );

            $osiedleIds = collect($item['osiedla'] ?? [])
                ->map(fn (string $nazwa) => $osiedlaByName->get($nazwa))
                ->filter()
                ->values()
                ->all();

            if (! empty($osiedleIds)) {
                $spoldzielnia->osiedla()->syncWithoutDetaching($osiedleIds);
            }
        }
    }
}
