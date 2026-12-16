<?php

namespace Tests\Feature;

use App\Models\Ogloszenie;
use App\Models\Osiedle;
use App\Models\Spoldzielnia;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OsiedlaApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_lista_i_szczegoly_osiedli(): void
    {
        $this->seed();

        $listResponse = $this->getJson('/api/osiedla');
        $listResponse->assertOk()
            ->assertJsonCount(15, 'data')
            ->assertJsonStructure([
                'data' => [
                    '*' => [
                        'id',
                        'nazwa',
                        'geojson' => ['type', 'coordinates'],
                        'srednia_cena_m2',
                        'centrum_lat',
                        'centrum_lon',
                        'ogloszenia_count',
                        'spoldzielnie_count',
                        'spoldzielnie',
                    ],
                ],
            ]);

        $srodmiescie = Osiedle::where('nazwa', 'Śródmieście')->firstOrFail();

        $this->getJson("/api/osiedla/{$srodmiescie->id}")
            ->assertOk()
            ->assertJsonPath('data.nazwa', 'Śródmieście')
            ->assertJsonPath('data.geojson.type', 'Polygon');

        $this->getJson('/api/osiedla/99999')->assertNotFound();
    }

    public function test_tworzenie_walidacja_edycja_i_usuwanie_osiedla(): void
    {
        $this->seed();
        $spoldzielnieIds = Spoldzielnia::orderBy('id')->limit(2)->pluck('id')->all();

        $payload = [
            'nazwa' => 'Osiedle Testowe Rzeszów',
            'geojson' => [
                'type' => 'Polygon',
                'coordinates' => [[
                    [22.001, 50.031],
                    [22.005, 50.031],
                    [22.005, 50.035],
                    [22.001, 50.035],
                    [22.001, 50.031],
                ]],
            ],
            'srednia_cena_m2' => 10450.5,
            'centrum_lat' => 50.033,
            'centrum_lon' => 22.003,
            'spoldzielnie_ids' => $spoldzielnieIds,
        ];

        $this->postJson('/api/osiedla', $payload)->assertUnauthorized();

        $user = User::where('rola', 'user')->firstOrFail();
        Sanctum::actingAs($user);
        $this->postJson('/api/osiedla', $payload)->assertForbidden();

        $admin = User::where('rola', 'admin')->firstOrFail();
        Sanctum::actingAs($admin);

        $createResponse = $this->postJson('/api/osiedla', $payload);
        $createResponse->assertCreated()
            ->assertJsonPath('data.nazwa', 'Osiedle Testowe Rzeszów')
            ->assertJsonPath('data.geojson.type', 'Polygon')
            ->assertJsonPath('data.srednia_cena_m2', 10450.5)
            ->assertJsonCount(2, 'data.spoldzielnie');

        $id = $createResponse->json('data.id');

        $this->assertDatabaseHas('osiedla', [
            'id' => $id,
            'nazwa' => 'Osiedle Testowe Rzeszów',
        ]);
        $this->assertDatabaseHas('osiedla_spoldzielnie', [
            'osiedle_id' => $id,
            'spoldzielnia_id' => $spoldzielnieIds[0],
        ]);

        // Walidacja 422
        $this->postJson('/api/osiedla', [
            'nazwa' => 'Osiedle Testowe Rzeszów',
            'geojson' => [
                'type' => 'Point',
                'coordinates' => [],
            ],
            'srednia_cena_m2' => -10,
            'centrum_lat' => 120,
            'spoldzielnie_ids' => [999999],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors([
                'nazwa',
                'geojson.type',
                'geojson.coordinates',
                'srednia_cena_m2',
                'centrum_lat',
                'spoldzielnie_ids.0',
            ]);

        // Edycja z podmiana spoldzielni
        $newSpoldzielniaId = Spoldzielnia::orderByDesc('id')->value('id');
        $this->putJson("/api/osiedla/{$id}", [
            'nazwa' => 'Osiedle Testowe Po Zmianie',
            'srednia_cena_m2' => 11200,
            'spoldzielnie_ids' => [$newSpoldzielniaId],
        ])->assertOk()
            ->assertJsonPath('data.nazwa', 'Osiedle Testowe Po Zmianie')
            ->assertJsonPath('data.srednia_cena_m2', 11200)
            ->assertJsonCount(1, 'data.spoldzielnie')
            ->assertJsonPath('data.spoldzielnie.0.id', $newSpoldzielniaId);

        $this->deleteJson("/api/osiedla/{$id}")->assertNoContent();
        $this->getJson("/api/osiedla/{$id}")->assertNotFound();
    }

    public function test_zagniezdzony_zasob_ogloszenia_dla_osiedla(): void
    {
        $this->seed();

        $osiedle = Osiedle::where('nazwa', 'Śródmieście')->firstOrFail();
        $aktywneCount = Ogloszenie::where('osiedle_id', $osiedle->id)
            ->where('aktywne', true)
            ->count();

        $this->assertGreaterThan(0, $aktywneCount);

        $response = $this->getJson("/api/osiedla/{$osiedle->id}/ogloszenia?per_page=5");
        $response->assertOk()
            ->assertJsonPath('meta.total', $aktywneCount)
            ->assertJsonStructure([
                'data' => [
                    '*' => [
                        'id',
                        'osiedle_id',
                        'tytul',
                        'cena',
                        'metraz',
                        'cena_m2',
                        'liczba_pokoi',
                        'obrazek_url',
                        'aktywne',
                        'uzytkownik',
                        'osiedle',
                    ],
                ],
                'meta' => ['current_page', 'last_page', 'per_page', 'total'],
            ]);

        $this->assertLessThanOrEqual(5, count($response->json('data')));
        foreach ($response->json('data') as $item) {
            $this->assertSame($osiedle->id, $item['osiedle_id']);
            $this->assertTrue($item['aktywne']);
        }

        // Dezaktywacja jednego ogloszenia zmniejsza liczbe wynikow o 1
        $pierwsze = Ogloszenie::where('osiedle_id', $osiedle->id)
            ->where('aktywne', true)
            ->firstOrFail();
        $pierwsze->update(['aktywne' => false]);

        $this->getJson("/api/osiedla/{$osiedle->id}/ogloszenia")
            ->assertOk()
            ->assertJsonPath('meta.total', $aktywneCount - 1);

        $this->getJson("/api/osiedla/{$osiedle->id}/ogloszenia?per_page=999")
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['per_page']);

        $this->getJson('/api/osiedla/99999/ogloszenia')->assertNotFound();
    }
}
