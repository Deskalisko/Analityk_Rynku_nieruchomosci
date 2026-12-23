<?php

namespace Tests\Feature;

use App\Models\Ogloszenie;
use App\Models\Osiedle;
use App\Models\Spoldzielnia;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OgloszeniaApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_lista_sfwp_filtrowanie_wyszukiwanie_sortowanie_i_paginacja(): void
    {
        $this->seed();

        // Paginacja
        $this->getJson('/api/ogloszenia?per_page=5&page=1')
            ->assertOk()
            ->assertJsonCount(5, 'data')
            ->assertJsonPath('meta.total', 220)
            ->assertJsonPath('meta.last_page', 44)
            ->assertJsonStructure([
                'data' => [
                    '*' => [
                        'id',
                        'tytul',
                        'cena',
                        'metraz',
                        'cena_m2',
                        'liczba_pokoi',
                        'klastr_id',
                        'nazwa_klastra',
                        'obrazek_url',
                        'uzytkownik',
                        'osiedle',
                    ],
                ],
            ]);

        // Lista nie ujawnia danych kontaktowych (telefon/email) w odpowiedzi zbiorczej
        $this->getJson('/api/ogloszenia?per_page=1&page=1')
            ->assertOk()
            ->assertJsonMissingPath('data.0.kontakt')
            ->assertJsonMissingPath('data.0.telefon_kontaktowy')
            ->assertJsonMissingPath('data.0.uzytkownik.email')
            ->assertJsonMissingPath('data.0.uzytkownik.telefon');

        // Filtrowanie po cenie, metrazu, pokojach i osiedlu
        $srodmiescie = Osiedle::where('nazwa', 'Śródmieście')->firstOrFail();
        $filtered = $this->getJson("/api/ogloszenia?osiedle_id={$srodmiescie->id}&cena_min=300000&cena_max=900000&metraz_min=30&metraz_max=80&liczba_pokoi=2")
            ->assertOk();

        foreach ($filtered->json('data') as $item) {
            $this->assertSame($srodmiescie->id, $item['osiedle_id']);
            $this->assertGreaterThanOrEqual(300000, $item['cena']);
            $this->assertLessThanOrEqual(900000, $item['cena']);
            $this->assertGreaterThanOrEqual(30, $item['metraz']);
            $this->assertLessThanOrEqual(80, $item['metraz']);
            $this->assertSame(2, $item['liczba_pokoi']);
        }

        // Filtrowanie po klastr_id
        Ogloszenie::orderBy('id')->limit(2)->update(['klastr_id' => -1]);
        $this->getJson('/api/ogloszenia?klastr_id=-1')
            ->assertOk()
            ->assertJsonPath('meta.total', 2);

        // Wyszukiwanie tekstowe bez wzgledu na wielkosc liter (ASCII + polskie znaki)
        $searchResponse = $this->getJson('/api/ogloszenia?q=MIESZKANIE&per_page=5')
            ->assertOk();
        $this->assertGreaterThan(0, $searchResponse->json('meta.total'));

        $searchPolishResponse = $this->getJson('/api/ogloszenia?q=' . urlencode('baranówka') . '&per_page=5')
            ->assertOk();
        $this->assertGreaterThan(0, $searchPolishResponse->json('meta.total'));

        // Znak '%' w wyszukiwarce jest eskejpowany i nie dopasowuje wszystkich ofert
        $this->getJson('/api/ogloszenia?q=' . urlencode('%'))
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        // Sortowanie rosnaco po cenie
        $sortedAsc = $this->getJson('/api/ogloszenia?sort_by=cena&sort_dir=asc&per_page=10')
            ->assertOk();
        $ceny = array_column($sortedAsc->json('data'), 'cena');
        $cenySorted = $ceny;
        sort($cenySorted);
        $this->assertSame($cenySorted, $ceny);

        // Sortowanie malejaco po metrazu
        $sortedMetraz = $this->getJson('/api/ogloszenia?sort_by=metraz&sort_dir=desc&per_page=10')
            ->assertOk();
        $metraze = array_column($sortedMetraz->json('data'), 'metraz');
        $metrazeSorted = $metraze;
        rsort($metrazeSorted);
        $this->assertSame($metrazeSorted, $metraze);

        // Walidacja 422
        $this->getJson('/api/ogloszenia?cena_min=500000&cena_max=200000&metraz_min=80&metraz_max=30&sort_by=nieznane&klastr_id=99')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['cena_max', 'metraz_max', 'sort_by', 'klastr_id']);
    }

    public function test_szczegoly_ogloszenia_z_wektorem_fcm_i_fallback_gdy_ai_niedostepne(): void
    {
        $this->seed();
        $ogloszenie = Ogloszenie::orderBy('id')->firstOrFail();

        Http::fake([
            '*/api/ai/assign-cluster' => Http::response([
                'klastr_id' => 1,
                'nazwa_klastra' => 'Standardowy',
                'czy_anomalia' => false,
                'czy_graniczna' => true,
                'pewnosc_fcm' => 0.58,
                'przynaleznosci' => [0.22, 0.58, 0.20],
                'przynaleznosci_proc' => [
                    'Ekonomiczny' => 22.0,
                    'Standardowy' => 58.0,
                    'Premium' => 20.0,
                ],
            ], 200),
        ]);

        $this->getJson("/api/ogloszenia/{$ogloszenie->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $ogloszenie->id)
            ->assertJsonPath('data.fcm.klastr_id', 1)
            ->assertJsonPath('data.fcm.czy_graniczna', true)
            ->assertJsonPath('data.fcm.przynaleznosci_proc.Standardowy', 58)
            ->assertJsonStructure([
                'data' => [
                    'kontakt' => ['imie', 'telefon', 'email'],
                ],
            ]);

        Http::fake([
            '*/api/ai/assign-cluster' => fn () => throw new ConnectionException('Connection refused'),
        ]);

        $this->getJson("/api/ogloszenia/{$ogloszenie->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $ogloszenie->id)
            ->assertJsonPath('data.fcm', null);

        $this->getJson('/api/ogloszenia/99999')->assertNotFound();

        $ogloszenie->update(['aktywne' => false]);
        $this->getJson("/api/ogloszenia/{$ogloszenie->id}")->assertNotFound();
    }

    public function test_crud_ogloszen_i_ochrona_idor_przez_policy(): void
    {
        $this->seed();

        $osiedle = Osiedle::firstOrFail();
        $spoldzielnia = Spoldzielnia::firstOrFail();
        $users = User::where('rola', 'user')->orderBy('id')->get();
        $userA = $users[0];
        $userB = $users[1];
        $admin = User::where('rola', 'admin')->firstOrFail();

        $payload = [
            'osiedle_id' => $osiedle->id,
            'spoldzielnia_id' => $spoldzielnia->id,
            'tytul' => 'Nowoczesne 3-pokojowe mieszkanie z balkonem',
            'opis' => 'Jasne mieszkanie po remoncie w Rzeszowie.',
            'cena' => 615000,
            'metraz' => 58.5,
            'liczba_pokoi' => 3,
            'czynsz' => 540,
            'pietro' => 2,
            'rok_budowy' => 2019,
        ];

        // Gosc nie moze tworzyc, edytowac ani usuwac
        $this->postJson('/api/ogloszenia', $payload)->assertUnauthorized();
        $existing = Ogloszenie::firstOrFail();
        $this->putJson("/api/ogloszenia/{$existing->id}", ['tytul' => 'Proba goscia'])->assertUnauthorized();
        $this->deleteJson("/api/ogloszenia/{$existing->id}")->assertUnauthorized();

        // User A tworzy ogloszenie (lat/lon uzupelnione automatycznie z osiedla)
        $userA->update(['telefon' => null]);
        Sanctum::actingAs($userA);

        $createResponse = $this->postJson('/api/ogloszenia', [
            ...$payload,
            'telefon_kontaktowy' => '+48 500 600 700',
            'zapisz_telefon_w_profilu' => true,
        ]);
        $createResponse->assertCreated()
            ->assertJsonPath('data.uzytkownik_id', $userA->id)
            ->assertJsonPath('data.tytul', 'Nowoczesne 3-pokojowe mieszkanie z balkonem')
            ->assertJsonPath('data.telefon_kontaktowy', '+48 500 600 700')
            ->assertJsonPath('data.kontakt.telefon', '+48 500 600 700')
            ->assertJsonPath('data.aktywne', true);

        $this->assertSame('+48 500 600 700', $userA->fresh()->telefon);

        $createdId = $createResponse->json('data.id');
        $created = Ogloszenie::findOrFail($createdId);
        $this->assertNotNull($created->lat);
        $this->assertNotNull($created->lon);

        // Walidacja 422 (w tym odrzucenie schematu innego niz http/https)
        $this->postJson('/api/ogloszenia', [
            'osiedle_id' => 999999,
            'tytul' => 'Ab',
            'cena' => -100,
            'metraz' => 0,
            'liczba_pokoi' => 0,
            'obrazek' => 'ftp://example.com/test.jpg',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['osiedle_id', 'tytul', 'cena', 'metraz', 'liczba_pokoi', 'obrazek']);

        // User B nie moze edytowac ani usunac oferty Usera A (ochrona IDOR)
        Sanctum::actingAs($userB);
        $this->putJson("/api/ogloszenia/{$createdId}", ['cena' => 500000])->assertForbidden();
        $this->deleteJson("/api/ogloszenia/{$createdId}")->assertForbidden();

        // User A edytuje wlasna oferte
        Sanctum::actingAs($userA);
        $this->putJson("/api/ogloszenia/{$createdId}", [
            'tytul' => 'Zaktualizowany tytuł oferty',
            'cena' => 599000,
        ])->assertOk()
            ->assertJsonPath('data.tytul', 'Zaktualizowany tytuł oferty')
            ->assertJsonPath('data.cena', 599000);

        // Admin moze edytowac cudze ogloszenie (np. dezaktywowac) i zobaczyc z ?wszystkie=1
        Sanctum::actingAs($admin);
        $this->putJson("/api/ogloszenia/{$createdId}", [
            'aktywne' => false,
        ])->assertOk()
            ->assertJsonPath('data.aktywne', false);

        $this->getJson('/api/ogloszenia?wszystkie=1&per_page=100')
            ->assertOk()
            ->assertJsonPath('meta.total', 221);

        // Po wylogowaniu/bez admina nieaktywne ogloszenie nie jest widoczne w ?wszystkie=1 ani bezposrednio w show()
        Sanctum::actingAs($userB);
        $this->getJson('/api/ogloszenia?wszystkie=1&per_page=100')
            ->assertOk()
            ->assertJsonPath('meta.total', 220);

        Http::fake([
            '*/api/ai/assign-cluster' => Http::response([], 503),
        ]);
        $this->getJson("/api/ogloszenia/{$createdId}")->assertNotFound();

        // Wlasciciel i admin nadal moga podejrzec nieaktywne ogloszenie
        Sanctum::actingAs($userA);
        $this->getJson("/api/ogloszenia/{$createdId}")->assertOk();

        // Admin usuwa ogloszenie
        Sanctum::actingAs($admin);
        $this->getJson("/api/ogloszenia/{$createdId}")->assertOk();
        $this->deleteJson("/api/ogloszenia/{$createdId}")->assertNoContent();
        $this->getJson("/api/ogloszenia/{$createdId}")->assertNotFound();
    }
}
