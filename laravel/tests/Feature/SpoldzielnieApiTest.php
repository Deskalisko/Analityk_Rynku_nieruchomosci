<?php

namespace Tests\Feature;

use App\Models\Osiedle;
use App\Models\Spoldzielnia;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SpoldzielnieApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_lista_i_szczegoly_spoldzielni(): void
    {
        $this->seed();

        $listResponse = $this->getJson('/api/spoldzielnie');
        $listResponse->assertOk()
            ->assertJsonCount(5, 'data')
            ->assertJsonStructure([
                'data' => [
                    '*' => [
                        'id',
                        'nazwa',
                        'skrot',
                        'aktualny_czynsz_m2',
                        'strona_www',
                        'ogloszenia_count',
                        'zgloszenia_czynszu_count',
                        'osiedla',
                    ],
                ],
            ]);

        $spoldzielnia = Spoldzielnia::where('skrot', 'RSM')->firstOrFail();

        $this->getJson("/api/spoldzielnie/{$spoldzielnia->id}")
            ->assertOk()
            ->assertJsonPath('data.skrot', 'RSM')
            ->assertJsonPath('data.zgloszenia_czynszu_count', 1);

        $this->getJson('/api/spoldzielnie/99999')->assertNotFound();
    }

    public function test_tworzenie_walidacja_edycja_i_usuwanie_spoldzielni(): void
    {
        $this->seed();
        $osiedlaIds = Osiedle::orderBy('id')->limit(2)->pluck('id')->all();

        $this->postJson('/api/spoldzielnie', [
            'nazwa' => 'Spółdzielnia Niezalogowana',
            'aktualny_czynsz_m2' => 9.85,
        ])->assertUnauthorized();

        $user = User::where('rola', 'user')->firstOrFail();
        Sanctum::actingAs($user);

        $this->postJson('/api/spoldzielnie', [
            'nazwa' => 'Spółdzielnia Zwykly User',
            'aktualny_czynsz_m2' => 9.85,
        ])->assertForbidden();

        $admin = User::where('rola', 'admin')->firstOrFail();
        Sanctum::actingAs($admin);

        $createResponse = $this->postJson('/api/spoldzielnie', [
            'nazwa' => 'Spółdzielnia Testowa Rzeszów',
            'skrot' => 'STR',
            'aktualny_czynsz_m2' => 9.85,
            'strona_www' => 'https://str-rzeszow.pl',
            'osiedla_ids' => $osiedlaIds,
        ]);

        $createResponse->assertCreated()
            ->assertJsonPath('data.nazwa', 'Spółdzielnia Testowa Rzeszów')
            ->assertJsonPath('data.aktualny_czynsz_m2', 9.85)
            ->assertJsonCount(2, 'data.osiedla');

        $id = $createResponse->json('data.id');

        $this->assertDatabaseHas('spoldzielnie', [
            'id' => $id,
            'skrot' => 'STR',
        ]);
        $this->assertDatabaseHas('osiedla_spoldzielnie', [
            'spoldzielnia_id' => $id,
            'osiedle_id' => $osiedlaIds[0],
        ]);

        // Duplikat nazwy i ujemny czynsz -> 422
        $this->postJson('/api/spoldzielnie', [
            'nazwa' => 'Spółdzielnia Testowa Rzeszów',
            'aktualny_czynsz_m2' => -5,
            'osiedla_ids' => [999999],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['nazwa', 'aktualny_czynsz_m2', 'osiedla_ids.0']);

        // Edycja z podmiana osiedli
        $newOsiedleId = Osiedle::orderByDesc('id')->value('id');
        $this->putJson("/api/spoldzielnie/{$id}", [
            'nazwa' => 'Spółdzielnia Testowa Po Zmianie',
            'aktualny_czynsz_m2' => 10.25,
            'osiedla_ids' => [$newOsiedleId],
        ])->assertOk()
            ->assertJsonPath('data.nazwa', 'Spółdzielnia Testowa Po Zmianie')
            ->assertJsonPath('data.aktualny_czynsz_m2', 10.25)
            ->assertJsonCount(1, 'data.osiedla')
            ->assertJsonPath('data.osiedla.0.id', $newOsiedleId);

        $this->deleteJson("/api/spoldzielnie/{$id}")->assertNoContent();
        $this->getJson("/api/spoldzielnie/{$id}")->assertNotFound();
    }

    public function test_zagniezdzony_zasob_zgloszenia_dla_spoldzielni(): void
    {
        $this->seed();
        $rsm = Spoldzielnia::where('skrot', 'RSM')->firstOrFail();

        $this->getJson("/api/spoldzielnie/{$rsm->id}/zgloszenia")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.spoldzielnia_id', $rsm->id)
            ->assertJsonPath('data.0.status', 'oczekujace')
            ->assertJsonMissingPath('data.0.uzytkownik.email')
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'nowa_stawka', 'status', 'komentarz', 'data_zgloszenia', 'uzytkownik', 'osiedle'],
                ],
            ]);

        $this->getJson('/api/spoldzielnie/99999/zgloszenia')->assertNotFound();
    }
}
