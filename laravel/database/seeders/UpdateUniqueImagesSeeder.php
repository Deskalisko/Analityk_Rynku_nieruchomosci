<?php

namespace Database\Seeders;

use App\Models\Ogloszenie;
use Illuminate\Database\Seeder;

class UpdateUniqueImagesSeeder extends Seeder
{
    private const USER_AGENT = 'AnalitykRynkuNieruchomosciBot/1.0 (kontakt@analityk-rzeszow.pl)';

    private const BAD_WORDS = [
        'efta', 'man ', 'woman', 'person', 'people', 'individual', 'hands', 'grooming',
        'selfie', 'depressed', 'cleaning', 'opener', 'garden', 'cafe', 'geograph',
        '18', '190', '191', '192', '193', '194', '195', '196', '197', '198', '199',
        'historic', 'museum', 'palace', 'castle', 'ruin', 'war', 'army', 'church',
        'kościoł', 'kosciol', 'parafia', 'pomnik', 'cmentarz', 'dworzec', 'painting',
        'drawing', 'map', 'plan', 'logo', 'herb', 'flaga', 'flag', 'old', 'vintage',
        'urine', 'diversion', 'hut', 'beach', 'hotel', 'office', 'school', 'szkoła',
        'hospital', 'prison', 'ship', 'train', 'motel', 'sanatorium', 'strawberry',
        'tractors', 'dingy', 'ptaków', 'dawne stajnie', 'abandoned', 'graffiti',
        'pożar', 'pozar', 'pks ', 'jelcz', 'karosa', 'toilet', 'lincoln',
        'ugandan', 'ladakhi', 'elanex', 'pgr', 'workout', 'dog ', 'sauna',
    ];

    public function run(): void
    {
        $ogloszenia = Ogloszenie::orderBy('id')->get();
        $this->command?->info("Aktualizacja zdjęć Wikimedia dla {$ogloszenia->count()} ogłoszeń...");

        $pool = $this->fetchWikimediaPool();
        $this->command?->info('Pobrano unikalnych linków z Wikimedia API: ' . count($pool));

        $updated = 0;
        $poolIndex = 0;

        $poolCount = count($pool);
        foreach ($ogloszenia as $ogloszenie) {
            //Pomijamy wlasne pliki wgrane przez uzytkownika na backendzie
            if ($ogloszenie->obrazek && ! str_starts_with($ogloszenie->obrazek, 'http')) {
                continue;
            }

            if ($poolCount > 0) {
                $ogloszenie->obrazek = $pool[$poolIndex % $poolCount];
                $ogloszenie->save();
                $poolIndex++;
                $updated++;
            }
        }

        $this->command?->info("Zakończono aktualizację zdjęć. Zaktualizowano z API: {$updated}");
    }

    /**
     * Pobiera zbiorczo czyste miniatury (800px) z Wikimedia Commons API z Api-User-Agent przeciw Rate Limitingowi.
     */
    private function fetchWikimediaPool(): array
    {
        $queries = [
            ['type' => 'cat', 'q' => 'Category:Apartment_buildings_in_Poland'],
            ['type' => 'cat', 'q' => 'Category:Blocks_of_flats_in_Poland'],
            ['type' => 'cat', 'q' => 'Category:Housing_estates_in_Poland'],
            ['type' => 'search', 'q' => 'intitle:"Interior of apartment"'],
            ['type' => 'search', 'q' => 'intitle:modern intitle:living intitle:room'],
            ['type' => 'search', 'q' => 'intitle:modern intitle:kitchen'],
            ['type' => 'search', 'q' => 'intitle:modern intitle:bedroom'],
            ['type' => 'search', 'q' => 'intitle:modern intitle:bathroom'],
            ['type' => 'search', 'q' => 'intitle:apartment intitle:living intitle:room'],
            ['type' => 'search', 'q' => 'intitle:apartment intitle:kitchen'],
            ['type' => 'search', 'q' => 'intitle:apartment intitle:bedroom'],
            ['type' => 'search', 'q' => 'intitle:osiedle intitle:mieszkaniowe'],
            ['type' => 'search', 'q' => 'intitle:blok intitle:mieszkalny'],
            ['type' => 'search', 'q' => 'intitle:apartamentowiec'],
        ];

        $urls = [];
        $seen = [];

        foreach ($queries as $entry) {
            $params = [
                'action' => 'query',
                'format' => 'json',
                'prop' => 'imageinfo',
                'iiprop' => 'url|mime|dimensions',
                'iiurlwidth' => 800,
            ];

            if ($entry['type'] === 'cat') {
                $params['generator'] = 'categorymembers';
                $params['gcmtitle'] = $entry['q'];
                $params['gcmtype'] = 'file';
                $params['gcmlimit'] = 40;
            } else {
                $params['generator'] = 'search';
                $params['gsrnamespace'] = 6;
                $params['gsrsearch'] = $entry['q'] . ' filetype:bitmap';
                $params['gsrlimit'] = 40;
            }

            $data = $this->requestJson('https://commons.wikimedia.org/w/api.php?' . http_build_query($params));
            foreach ($data['query']['pages'] ?? [] as $page) {
                $title = strtolower($page['title'] ?? '');
                $info = $page['imageinfo'][0] ?? [];
                $mime = $info['mime'] ?? '';
                $w = (int) ($info['width'] ?? 0);
                $h = (int) ($info['height'] ?? 0);
                $thumb = $info['thumburl'] ?? ($info['url'] ?? null);

                if ($mime !== 'image/jpeg' || ! $thumb || $w < 600 || $h < 400 || isset($seen[$thumb])) {
                    continue;
                }

                $isBad = false;
                foreach (self::BAD_WORDS as $bad) {
                    if (str_contains($title, $bad)) {
                        $isBad = true;
                        break;
                    }
                }
                if ($isBad) {
                    continue;
                }

                $seen[$thumb] = true;
                $urls[] = $thumb;
            }

            //Delikatna przerwa miedzy zapytaniami przeciw HTTP 429
            usleep(250000);
        }

        return $urls;
    }

    private function requestJson(string $url): array
    {
        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_USERAGENT, self::USER_AGENT);
        curl_setopt($ch, CURLOPT_TIMEOUT, 10);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
        curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, false);

        $response = curl_exec($ch);
        curl_close($ch);

        if (! $response) {
            return [];
        }

        $decoded = json_decode($response, true);
        return is_array($decoded) ? $decoded : [];
    }
}
