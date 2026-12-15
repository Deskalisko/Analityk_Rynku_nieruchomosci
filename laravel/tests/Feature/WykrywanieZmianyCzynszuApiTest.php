<?php

namespace Tests\Feature;

use App\Models\Ogloszenie;
use App\Models\Osiedle;
use App\Models\Spoldzielnia;
use App\Models\User;
use App\Models\ZgloszenieCzynszu;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WykrywanieZmianyCzynszuApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_dodanie_ogloszenia_z_inna_stawka_tworzy_zgloszenie_czynszu(): void
    {
        $this->seed();

        $user = User::where('rola', 'user')->firstOrFail();
        $osiedle = Osiedle::firstOrFail();
        $spoldzielnia = Spoldzielnia::where('skrot', 'RSM')->firstOrFail();
        $nowaStawka = round((float) $spoldzielnia->aktualny_czynsz_m2 + 1.50, 2);
        $metraz = 50.0;
        $czynsz = round($nowaStawka * $metraz, 2);

        Sanctum::actingAs($user);

        $response = $this->postJson('/api/ogloszenia', [
            'osiedle_id' => $osiedle->id,
            'spoldzielnia_id' => $spoldzielnia->id,
            'tytul' => 'Testowe mieszkanie z wyzszym czynszem',
            'cena' => 520000,
            'metraz' => $metraz,
            'liczba_pokoi' => 2,
            'czynsz' => $czynsz,
        ]);

        $response->assertCreated()
            ->assertJsonPath('zgloszenie_czynszu.wykryto_zmiane', true)
            ->assertJsonPath('zgloszenie_czynszu.utworzono_zgloszenie', true)
            ->assertJsonPath('zgloszenie_czynszu.status', 'oczekujace')
            ->assertJsonPath('zgloszenie_czynszu.wyliczona_stawka_m2', $nowaStawka);

        $zgloszenieId = $response->json('zgloszenie_czynszu.zgloszenie_id');

        $this->assertDatabaseHas('zgloszenia_czynszu', [
            'id' => $zgloszenieId,
            'uzytkownik_id' => $user->id,
            'spoldzielnia_id' => $spoldzielnia->id,
            'osiedle_id' => $osiedle->id,
            'nowa_stawka' => $nowaStawka,
            'status' => 'oczekujace',
        ]);
    }

    public function test_brak_zgloszenia_gdy_stawka_zgodna_lub_brak_spoldzielni_czynszu(): void
    {
        $this->seed();

        $user = User::where('rola', 'user')->firstOrFail();
        $osiedle = Osiedle::firstOrFail();
        $spoldzielnia = Spoldzielnia::where('skrot', 'RSM')->firstOrFail();
        $liczbaPrzed = ZgloszenieCzynszu::count();

        Sanctum::actingAs($user);

        // Stawka identyczna z bazowa (roznica < 0.05)
        $metraz = 50.0;
        $czynszZgodny = round((float) $spoldzielnia->aktualny_czynsz_m2 * $metraz, 2);
        $this->postJson('/api/ogloszenia', [
            'osiedle_id' => $osiedle->id,
            'spoldzielnia_id' => $spoldzielnia->id,
            'tytul' => 'Mieszkanie ze stawka zgodna',
            'cena' => 490000,
            'metraz' => $metraz,
            'liczba_pokoi' => 2,
            'czynsz' => $czynszZgodny,
        ])->assertCreated()
            ->assertJsonPath('zgloszenie_czynszu.wykryto_zmiane', false)
            ->assertJsonPath('zgloszenie_czynszu.powod', 'stawka_zgodna');

        // Brak spoldzielni lub brak czynszu
        $this->postJson('/api/ogloszenia', [
            'osiedle_id' => $osiedle->id,
            'spoldzielnia_id' => null,
            'tytul' => 'Mieszkanie rynek pierwotny bez spoldzielni',
            'cena' => 540000,
            'metraz' => 55,
            'liczba_pokoi' => 3,
            'czynsz' => 600,
        ])->assertCreated()
            ->assertJsonPath('zgloszenie_czynszu.wykryto_zmiane', false)
            ->assertJsonPath('zgloszenie_czynszu.powod', 'brak_spoldzielni_lub_czynszu');

        $this->assertSame($liczbaPrzed, ZgloszenieCzynszu::count());
    }

    public function test_edycja_ogloszenia_tworzy_zgloszenie_bez_duplikatow_i_admin_moze_zatwierdzic(): void
    {
        $this->seed();

        $user = User::where('rola', 'user')->firstOrFail();
        $admin = User::where('rola', 'admin')->firstOrFail();
        $spoldzielnia = Spoldzielnia::where('skrot', 'RSM')->firstOrFail();

        $ogloszenie = Ogloszenie::where('uzytkownik_id', $user->id)
            ->where('spoldzielnia_id', $spoldzielnia->id)
            ->firstOrFail();

        $nowaStawka = round((float) $spoldzielnia->aktualny_czynsz_m2 + 2.20, 2);
        $nowyCzynsz = round($nowaStawka * (float) $ogloszenie->metraz, 2);

        Sanctum::actingAs($user);

        // Pierwsza edycja tworzy oczekujace zgloszenie
        $firstUpdate = $this->putJson("/api/ogloszenia/{$ogloszenie->id}", [
            'czynsz' => $nowyCzynsz,
        ])->assertOk()
            ->assertJsonPath('zgloszenie_czynszu.wykryto_zmiane', true)
            ->assertJsonPath('zgloszenie_czynszu.utworzono_zgloszenie', true);

        $zgloszenieId = $firstUpdate->json('zgloszenie_czynszu.zgloszenie_id');

        // Powtorna edycja z ta sama stawka nie dubluje zgloszenia
        $this->putJson("/api/ogloszenia/{$ogloszenie->id}", [
            'czynsz' => $nowyCzynsz,
        ])->assertOk()
            ->assertJsonPath('zgloszenie_czynszu.wykryto_zmiane', true)
            ->assertJsonPath('zgloszenie_czynszu.utworzono_zgloszenie', false)
            ->assertJsonPath('zgloszenie_czynszu.zgloszenie_id', $zgloszenieId);

        $this->assertSame(
            1,
            ZgloszenieCzynszu::where('spoldzielnia_id', $spoldzielnia->id)
                ->where('status', 'oczekujace')
                ->where('nowa_stawka', $nowaStawka)
                ->count()
        );

        // Admin zatwierdza i aktualizuje stawke bazowa spoldzielni
        Sanctum::actingAs($admin);
        $this->postJson("/api/zgloszenia-czynszu/{$zgloszenieId}/zatwierdz", [
            'komentarz' => 'Zatwierdzone po wykryciu z oferty.',
        ])->assertOk()
            ->assertJsonPath('data.status', 'zatwierdzone');

        $spoldzielnia->refresh();
        $this->assertSame($nowaStawka, (float) $spoldzielnia->aktualny_czynsz_m2);
    }
}
