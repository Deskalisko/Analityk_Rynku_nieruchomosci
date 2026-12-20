<?php

namespace Tests\Feature;

use App\Models\Ogloszenie;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AnalizaAiApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_statystyki_przed_i_po_przeliczeniu_modeli_ai(): void
    {
        Storage::fake('local');
        $this->seed();

        $this->getJson('/api/admin/analiza/statystyki')->assertUnauthorized();
        $this->postJson('/api/admin/analiza/przelicz')->assertUnauthorized();

        $user = User::where('rola', 'user')->firstOrFail();
        Sanctum::actingAs($user);

        $this->getJson('/api/admin/analiza/statystyki')->assertForbidden();
        $this->postJson('/api/admin/analiza/przelicz')->assertForbidden();

        $admin = User::where('rola', 'admin')->firstOrFail();
        Sanctum::actingAs($admin);

        $before = $this->getJson('/api/admin/analiza/statystyki')
            ->assertOk()
            ->assertJsonPath('czy_przeliczono', false)
            ->assertJsonPath('baza.liczba_ofert_aktywnych', 220)
            ->assertJsonPath('baza.liczba_ofert_z_klastrem', 0)
            ->assertJsonPath('ostatnie_przeliczenie', null);

        $this->assertNotEmpty($before->json('baza.srednie_ceny_osiedli'));

        $ofertyIds = Ogloszenie::orderBy('id')->pluck('id')->all();
        $przypisania = [];
        foreach ($ofertyIds as $idx => $id) {
            $klastrId = $idx < 14 ? -1 : ($idx % 3);
            $przypisania[] = [
                'id' => $id,
                'klastr_id' => $klastrId,
                'czy_anomalia' => $klastrId === -1,
            ];
        }

        Http::fake([
            '*/api/ai/retrain-and-evaluate' => Http::response([
                'status' => 'evaluated',
                'zrodlo_danych' => 'payload',
                'liczba_ofert' => count($ofertyIds),
                'regresja' => [
                    'best_model' => 'LinearRegression',
                    'mae' => 33410.37,
                    'rmse' => 40658.68,
                ],
                'klastrowanie' => [
                    'fcm' => ['fpc' => 0.6905, 'silhouette_score' => 0.4186],
                    'kmeans' => ['inertia' => 357.90, 'silhouette_score' => 0.4848],
                    'dbscan' => ['liczba_anomalii' => 14, 'silhouette_score' => 0.3974],
                ],
                'porownanie_fcm_vs_kmeans' => [
                    'zgodnosc_etykiet_proc' => 48.64,
                    'adjusted_rand_index' => 0.3012,
                ],
                'anomalie' => array_slice($przypisania, 0, 14),
                'przypisania_ofert' => $przypisania,
            ], 200),
        ]);

        $this->postJson('/api/admin/analiza/przelicz')
            ->assertOk()
            ->assertJsonPath('liczba_ofert', 220)
            ->assertJsonPath('zaktualizowane_oferty', 220)
            ->assertJsonPath('regresja.best_model', 'LinearRegression');

        Storage::disk('local')->assertExists('ai_raport.json');
        $this->assertSame(220, Ogloszenie::whereNotNull('klastr_id')->count());
        $this->assertSame(14, Ogloszenie::where('klastr_id', -1)->count());

        $this->getJson('/api/admin/analiza/statystyki')
            ->assertOk()
            ->assertJsonPath('czy_przeliczono', true)
            ->assertJsonPath('baza.liczba_ofert_z_klastrem', 220)
            ->assertJsonPath('baza.liczba_anomalii', 14)
            ->assertJsonCount(14, 'baza.anomalie_w_bazie')
            ->assertJsonPath('ostatnie_przeliczenie.regresja.best_model', 'LinearRegression');
    }

    public function test_przelicz_obsluguje_bledy_mikroserwisu_ai(): void
    {
        Storage::fake('local');
        $this->seed();

        $admin = User::where('rola', 'admin')->firstOrFail();
        Sanctum::actingAs($admin);

        Http::fake([
            '*/api/ai/retrain-and-evaluate' => Http::response(['error' => 'blad'], 500),
        ]);

        $this->postJson('/api/admin/analiza/przelicz')->assertStatus(502);

        Http::fake([
            '*/api/ai/retrain-and-evaluate' => fn () => throw new ConnectionException('Connection refused'),
        ]);

        $this->postJson('/api/admin/analiza/przelicz')->assertStatus(503);
    }

    public function test_komenda_ai_przelicz_startowe_jest_idempotentna(): void
    {
        Storage::fake('local');
        $this->seed();

        $ofertyIds = Ogloszenie::orderBy('id')->pluck('id')->all();
        $przypisania = [];
        foreach ($ofertyIds as $idx => $id) {
            $przypisania[] = [
                'id' => $id,
                'klastr_id' => $idx < 14 ? -1 : ($idx % 3),
            ];
        }

        Http::fake([
            '*/health' => Http::response(['status' => 'healthy'], 200),
            '*/api/ai/retrain-and-evaluate' => Http::response([
                'status' => 'evaluated',
                'zrodlo_danych' => 'payload',
                'liczba_ofert' => count($ofertyIds),
                'przypisania_ofert' => $przypisania,
            ], 200),
        ]);

        $this->artisan('ai:przelicz-startowe', ['--wait' => 1])->assertSuccessful();

        $this->assertSame(220, Ogloszenie::whereNotNull('klastr_id')->count());
        $this->assertSame(14, Ogloszenie::where('klastr_id', -1)->count());
        Http::assertSentCount(2);

        // Ponowne uruchomienie nie powinno ponownie odpytywac serwisu AI.
        $this->artisan('ai:przelicz-startowe', ['--wait' => 1])->assertSuccessful();
        Http::assertSentCount(2);
    }
}
