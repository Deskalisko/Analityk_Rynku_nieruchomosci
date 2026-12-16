<?php

namespace Tests\Feature;

use App\Models\Ogloszenie;
use App\Models\Osiedle;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WycenaAiApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_publiczny_kalkulator_wyceny_zwraca_estymacje_bez_zapisu_w_bazie(): void
    {
        $this->seed();

        $osiedle = Osiedle::where('nazwa', 'Baranówka')->firstOrFail();
        $liczbaOfertPrzed = Ogloszenie::count();

        Http::fake([
            '*/api/ai/predict-price' => Http::response([
                'sugerowana_cena' => 531200.0,
                'cena_m2' => 9658.18,
                'mae' => 33410.37,
                'rmse' => 40658.68,
                'model' => 'LinearRegression',
                'best_model' => 'LinearRegression',
                'porownanie_modeli' => [
                    'LinearRegression' => ['sugerowana_cena' => 531200.0, 'cena_m2' => 9658.18],
                    'RandomForestRegressor' => ['sugerowana_cena' => 528500.0, 'cena_m2' => 9609.09],
                ],
                'dane_wejsciowe' => [
                    'metraz' => 55.0,
                    'liczba_pokoi' => 3,
                    'czynsz' => null,
                    'osiedle' => 'Baranówka',
                ],
            ], 200),
        ]);

        $responseId = $this->postJson('/api/wycena', [
            'metraz' => 55,
            'liczba_pokoi' => 3,
            'osiedle_id' => $osiedle->id,
        ]);

        $responseId->assertOk()
            ->assertJsonPath('sugerowana_cena', 531200)
            ->assertJsonPath('cena_m2', 9658.18)
            ->assertJsonPath('model', 'LinearRegression')
            ->assertJsonPath('best_model', 'LinearRegression')
            ->assertJsonPath('osiedle.id', $osiedle->id)
            ->assertJsonPath('osiedle.nazwa', 'Baranówka')
            ->assertJsonStructure([
                'sugerowana_cena',
                'cena_m2',
                'model',
                'best_model',
                'mae',
                'rmse',
                'porownanie_modeli',
                'osiedle' => ['id', 'nazwa', 'srednia_cena_m2'],
                'porownanie_z_osiedlem' => ['srednia_cena_m2_osiedla', 'roznica_cena_m2', 'roznica_proc'],
                'dane_wejsciowe',
            ]);

        $this->assertEquals(
            (float) $osiedle->srednia_cena_m2,
            (float) $responseId->json('porownanie_z_osiedlem.srednia_cena_m2_osiedla')
        );
        $this->assertEquals(
            round(9658.18 - (float) $osiedle->srednia_cena_m2, 2),
            (float) $responseId->json('porownanie_z_osiedlem.roznica_cena_m2')
        );

        // Zapytanie po nazwie osiedla i z opcjonalnym czynszem + wybranym modelem
        $this->postJson('/api/wycena', [
            'metraz' => 55,
            'liczba_pokoi' => 3,
            'czynsz' => 500,
            'osiedle' => 'Baranówka',
            'model' => 'RandomForestRegressor',
        ])->assertOk()
            ->assertJsonPath('osiedle.nazwa', 'Baranówka');

        $this->assertSame($liczbaOfertPrzed, Ogloszenie::count());
    }

    public function test_kalkulator_wyceny_walidacja_422_i_bledy_serwisu_ai_502_503(): void
    {
        $this->seed();
        $osiedle = Osiedle::firstOrFail();

        $this->postJson('/api/wycena', [
            'metraz' => -10,
            'liczba_pokoi' => 0,
            'model' => 'UnknownModel',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['metraz', 'liczba_pokoi', 'osiedle_id', 'osiedle', 'model']);

        Http::fake([
            '*/api/ai/predict-price' => Http::response(['error' => 'blad ai'], 500),
        ]);

        $this->postJson('/api/wycena', [
            'metraz' => 50,
            'liczba_pokoi' => 2,
            'osiedle_id' => $osiedle->id,
        ])->assertStatus(502);

        Http::fake([
            '*/api/ai/predict-price' => fn () => throw new ConnectionException('Connection refused'),
        ]);

        $this->postJson('/api/wycena', [
            'metraz' => 50,
            'liczba_pokoi' => 2,
            'osiedle_id' => $osiedle->id,
        ])->assertStatus(503);
    }

    public function test_zapis_i_edycja_ogloszenia_zapisuje_sugerowana_cena_ai_i_klastr_id(): void
    {
        $this->seed();

        $user = User::where('rola', 'user')->firstOrFail();
        $osiedle = Osiedle::firstOrFail();
        Sanctum::actingAs($user);

        Http::fake(function (\Illuminate\Http\Client\Request $request) {
            $data = $request->data();
            $metraz = (float) ($data['metraz'] ?? 0);

            if (str_ends_with($request->url(), '/api/ai/predict-price')) {
                if ($metraz === 46.0) {
                    throw new ConnectionException('Connection refused');
                }

                return Http::response([
                    'sugerowana_cena' => $metraz === 60.0 ? 610000.0 : 545000.0,
                    'cena_m2' => 10900.0,
                ], 200);
            }

            if (str_ends_with($request->url(), '/api/ai/assign-cluster')) {
                if ($metraz === 46.0) {
                    throw new ConnectionException('Connection refused');
                }

                return Http::response($metraz === 60.0 ? [
                    'klastr_id' => -1,
                    'nazwa_klastra' => 'Anomalia rynkowa',
                    'czy_anomalia' => true,
                    'czy_graniczna' => false,
                ] : [
                    'klastr_id' => 1,
                    'nazwa_klastra' => 'Standardowy',
                    'czy_anomalia' => false,
                    'czy_graniczna' => false,
                ], 200);
            }

            return Http::response([], 404);
        });

        $createResponse = $this->postJson('/api/ogloszenia', [
            'osiedle_id' => $osiedle->id,
            'tytul' => 'Mieszkanie z automatyczna wycena AI',
            'cena' => 550000,
            'metraz' => 50,
            'liczba_pokoi' => 2,
            'czynsz' => 450,
        ]);

        $createResponse->assertCreated()
            ->assertJsonPath('data.sugerowana_cena_ai', 545000)
            ->assertJsonPath('data.klastr_id', 1)
            ->assertJsonPath('data.nazwa_klastra', 'Standardowy');

        $id = $createResponse->json('data.id');
        $this->assertDatabaseHas('ogloszenia', [
            'id' => $id,
            'sugerowana_cena_ai' => 545000.00,
            'klastr_id' => 1,
        ]);

        $this->putJson("/api/ogloszenia/{$id}", [
            'cena' => 1950000,
            'metraz' => 60,
        ])->assertOk()
            ->assertJsonPath('data.sugerowana_cena_ai', 610000)
            ->assertJsonPath('data.klastr_id', -1)
            ->assertJsonPath('data.nazwa_klastra', 'Anomalia rynkowa');

        $this->assertDatabaseHas('ogloszenia', [
            'id' => $id,
            'sugerowana_cena_ai' => 610000.00,
            'klastr_id' => -1,
        ]);

        // Fallback gdy mikroserwis AI nie odpowiada: ogloszenie nadal zapisuje sie bez bledu
        $this->postJson('/api/ogloszenia', [
            'osiedle_id' => $osiedle->id,
            'tytul' => 'Oferta gdy serwis AI jest offline',
            'cena' => 480000,
            'metraz' => 46,
            'liczba_pokoi' => 2,
        ])->assertCreated()
            ->assertJsonPath('data.sugerowana_cena_ai', null)
            ->assertJsonPath('data.klastr_id', null);
    }
}
