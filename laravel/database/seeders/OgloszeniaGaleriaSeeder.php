<?php

namespace Database\Seeders;

use App\Models\Ogloszenie;
use Illuminate\Database\Seeder;

class OgloszeniaGaleriaSeeder extends Seeder
{
    public function run(): void
    {
        $pool = Ogloszenie::query()
            ->whereNotNull('obrazek')
            ->where('obrazek', 'like', 'http%')
            ->orderBy('id')
            ->pluck('obrazek')
            ->unique()
            ->values()
            ->all();

        $poolCount = count($pool);
        if ($poolCount < 2) {
            $this->command?->warn('Zbyt mala pula unikalnych zdjec w tabeli ogloszenia, pomijam galeria.');

            return;
        }

        // Rozdzielamy pule na kategorie po nazwie pliku z Wikimedia, zeby kazde ogloszenie mialo
        // roznorodna galerie (np. osiedle/budynek + salon + kuchnia + sypialnia/lazienka).
        $exteriors = [];
        $living = [];
        $kitchens = [];
        $bedrooms = [];
        $bathrooms = [];
        $others = [];

        foreach ($pool as $url) {
            $lower = strtolower(rawurldecode($url));
            if (str_contains($lower, 'kitchen') || str_contains($lower, 'kuchn')) {
                $kitchens[] = $url;
            } elseif (str_contains($lower, 'bedroom') || str_contains($lower, 'sypialn')) {
                $bedrooms[] = $url;
            } elseif (str_contains($lower, 'bath') || str_contains($lower, 'lazienk')) {
                $bathrooms[] = $url;
            } elseif (str_contains($lower, 'living') || str_contains($lower, 'salon') || str_contains($lower, 'interior')) {
                $living[] = $url;
            } elseif (
                str_contains($lower, 'osiedle')
                || str_contains($lower, 'blok')
                || str_contains($lower, 'apartamentowiec')
                || str_contains($lower, 'building')
                || str_contains($lower, 'flat')
            ) {
                $exteriors[] = $url;
            } else {
                $others[] = $url;
            }
        }

        $buckets = array_values(array_filter([
            $exteriors,
            $living,
            $kitchens,
            $bedrooms,
            $bathrooms,
            $others,
        ], fn (array $bucket) => count($bucket) > 0));

        $updated = 0;

        Ogloszenie::query()->orderBy('id')->chunkById(100, function ($ogloszenia) use ($pool, $poolCount, $buckets, &$updated): void {
            foreach ($ogloszenia as $ogloszenie) {
                if (is_array($ogloszenie->galeria) && count($ogloszenie->galeria) >= 3) {
                    continue;
                }

                $cover = $ogloszenie->obrazek;
                $targetExtras = 4; // 1 okladka + 4 dodatkowe = 5 zdjec na ogloszenie
                $extras = [];
                $used = $cover ? [$cover => true] : [];

                // Po jednym zdjeciu z roznych kategorii (deterministycznie po id)
                $bucketCount = count($buckets);
                for ($step = 0; $step < $bucketCount && count($extras) < $targetExtras; $step++) {
                    $bucket = $buckets[($ogloszenie->id + $step) % $bucketCount];
                    $candidate = $bucket[($ogloszenie->id * 7 + $step * 3) % count($bucket)];
                    if (! isset($used[$candidate])) {
                        $used[$candidate] = true;
                        $extras[] = $candidate;
                    }
                }

                // Uzupelnienie z calej puli, gdyby w kategoriach zabraklo unikalnych URL-i
                $cursor = ($ogloszenie->id * 11) % $poolCount;
                $tries = 0;
                while (count($extras) < $targetExtras && $tries < $poolCount) {
                    $candidate = $pool[$cursor];
                    $cursor = ($cursor + 1) % $poolCount;
                    $tries++;

                    if (! isset($used[$candidate])) {
                        $used[$candidate] = true;
                        $extras[] = $candidate;
                    }
                }

                if (! empty($extras)) {
                    $ogloszenie->galeria = $extras;
                    $ogloszenie->save();
                    $updated++;
                }
            }
        });

        $this->command?->info("Zaktualizowano galerie zdjec dla {$updated} ogloszen.");
    }
}
