<?php

namespace Tests\Feature;

use App\Models\Spoldzielnia;
use App\Models\User;
use App\Models\ZgloszenieCzynszu;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ZgloszeniaCzynszuApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_lista_sfwp_paginacja_filtrowanie_wyszukiwanie_sortowanie(): void
    {
        $this->seed();

        $this->getJson('/api/zgloszenia-czynszu')->assertUnauthorized();

        $admin = User::where('rola', 'admin')->firstOrFail();
        Sanctum::actingAs($admin);

        // Paginacja
        $this->getJson('/api/zgloszenia-czynszu?per_page=2&page=1')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.total', 4)
            ->assertJsonPath('meta.last_page', 2);

        // Filtrowanie po statusie i sortowanie rosnaco po nowej stawce
        $filtered = $this->getJson('/api/zgloszenia-czynszu?status=oczekujace&sort_by=nowa_stawka&sort_dir=asc')
            ->assertOk()
            ->assertJsonCount(2, 'data');

        $stawki = array_column($filtered->json('data'), 'nowa_stawka');
        $this->assertSame([9.95, 10.35], $stawki);

        // Filtrowanie po zakresie dat od-do (ostatnie 3 dni -> 2 zgloszenia z -1 i -2 dni)
        $dataOd = now()->subDays(3)->toDateString();
        $dataDo = now()->toDateString();
        $this->getJson("/api/zgloszenia-czynszu?data_od={$dataOd}&data_do={$dataDo}")
            ->assertOk()
            ->assertJsonCount(2, 'data');

        // Wyszukiwanie tekstowe bez wzgledu na wielkosc liter
        $this->getJson('/api/zgloszenia-czynszu?q=rsm')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.spoldzielnia.skrot', 'RSM');

        // Walidacja 422 dla blednego zakresu dat i statusu
        $this->getJson('/api/zgloszenia-czynszu?data_od=2026-12-31&data_do=2026-01-01&status=nieznany')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['data_do', 'status']);
    }

    public function test_szczegoly_zatwierdzanie_i_odrzucanie_zgloszenia(): void
    {
        $this->seed();

        $rsm = Spoldzielnia::where('skrot', 'RSM')->firstOrFail();
        $poprzedniaStawkaRsm = (float) $rsm->aktualny_czynsz_m2;

        $zgloszenieRsm = ZgloszenieCzynszu::where('spoldzielnia_id', $rsm->id)
            ->where('status', 'oczekujace')
            ->firstOrFail();

        $user = User::where('rola', 'user')->firstOrFail();
        Sanctum::actingAs($user);

        $this->getJson("/api/zgloszenia-czynszu/{$zgloszenieRsm->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $zgloszenieRsm->id);

        $this->postJson("/api/zgloszenia-czynszu/{$zgloszenieRsm->id}/zatwierdz")
            ->assertForbidden();
        $this->postJson("/api/zgloszenia-czynszu/{$zgloszenieRsm->id}/odrzuc")
            ->assertForbidden();

        // Inny zwykly uzytkownik nie moze podejrzec cudzego zgloszenia ani zobaczyc go na liscie (IDOR)
        $innyUser = User::where('rola', 'user')->where('id', '!=', $zgloszenieRsm->uzytkownik_id)->firstOrFail();
        Sanctum::actingAs($innyUser);

        $this->getJson("/api/zgloszenia-czynszu/{$zgloszenieRsm->id}")
            ->assertForbidden();

        $listaInnego = $this->getJson('/api/zgloszenia-czynszu')->assertOk()->json('data');
        foreach ($listaInnego as $wpis) {
            $this->assertSame($innyUser->id, $wpis['uzytkownik_id']);
        }

        $admin = User::where('rola', 'admin')->firstOrFail();
        Sanctum::actingAs($admin);

        $this->getJson("/api/zgloszenia-czynszu/{$zgloszenieRsm->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $zgloszenieRsm->id);

        $this->getJson('/api/zgloszenia-czynszu/99999')->assertNotFound();

        // Zatwierdzenie aktualizuje stawke bazowa spoldzielni
        $this->postJson("/api/zgloszenia-czynszu/{$zgloszenieRsm->id}/zatwierdz", [
            'komentarz' => 'Potwierdzone uchwałą RSM.',
        ])->assertOk()
            ->assertJsonPath('poprzednia_stawka', $poprzedniaStawkaRsm)
            ->assertJsonPath('nowa_stawka', (float) $zgloszenieRsm->nowa_stawka)
            ->assertJsonPath('data.status', 'zatwierdzone');

        $rsm->refresh();
        $this->assertSame((float) $zgloszenieRsm->nowa_stawka, (float) $rsm->aktualny_czynsz_m2);

        // Ponowne rozpatrzenie zwraca 422
        $this->postJson("/api/zgloszenia-czynszu/{$zgloszenieRsm->id}/zatwierdz")
            ->assertUnprocessable();

        // Odrzucenie drugiego oczekujacego zgloszenia nie zmienia stawki spoldzielni
        $projektant = Spoldzielnia::where('skrot', 'SM Projektant')->firstOrFail();
        $stawkaProjektantPrzed = (float) $projektant->aktualny_czynsz_m2;

        $zgloszenieProjektant = ZgloszenieCzynszu::where('spoldzielnia_id', $projektant->id)
            ->where('status', 'oczekujace')
            ->firstOrFail();

        $this->postJson("/api/zgloszenia-czynszu/{$zgloszenieProjektant->id}/odrzuc", [
            'komentarz' => 'Brak załącznika z nowym wykazem.',
        ])->assertOk()
            ->assertJsonPath('data.status', 'odrzucone');

        $projektant->refresh();
        $this->assertSame($stawkaProjektantPrzed, (float) $projektant->aktualny_czynsz_m2);

        $this->postJson("/api/zgloszenia-czynszu/{$zgloszenieProjektant->id}/odrzuc")
            ->assertUnprocessable();
    }
}
