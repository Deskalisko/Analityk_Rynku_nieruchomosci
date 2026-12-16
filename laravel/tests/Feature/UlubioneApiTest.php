<?php

namespace Tests\Feature;

use App\Models\Ogloszenie;
use App\Models\Ulubione;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UlubioneApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_ulubione_wymagaja_logowania_i_zwracaja_liste_uzytkownika(): void
    {
        $this->seed();
        $ogloszenie = Ogloszenie::firstOrFail();

        $this->getJson('/api/ulubione')->assertUnauthorized();
        $this->postJson("/api/ulubione/{$ogloszenie->id}")->assertUnauthorized();
        $this->deleteJson("/api/ulubione/{$ogloszenie->id}")->assertUnauthorized();

        $user = User::where('email', 'user@analityk.pl')->firstOrFail();
        Sanctum::actingAs($user);

        $expectedCount = $user->ulubioneOgloszenia()->where('aktywne', true)->count();
        $this->assertGreaterThan(0, $expectedCount);

        $this->getJson('/api/ulubione?per_page=10')
            ->assertOk()
            ->assertJsonPath('meta.total', $expectedCount)
            ->assertJsonStructure([
                'data' => [
                    '*' => [
                        'id',
                        'tytul',
                        'cena',
                        'metraz',
                        'cena_m2',
                        'liczba_pokoi',
                        'obrazek_url',
                        'osiedle',
                    ],
                ],
                'meta' => ['current_page', 'last_page', 'per_page', 'total'],
            ]);

        $this->getJson('/api/ulubione?per_page=999')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['per_page']);
    }

    public function test_dodawanie_idempotentnosc_usuwanie_i_policy_ulubionych(): void
    {
        $this->seed();

        $userA = User::where('email', 'user@analityk.pl')->firstOrFail();
        $userB = User::where('email', 'anna@analityk.pl')->firstOrFail();

        $existingIds = array_merge(
            $userA->ulubioneOgloszenia()->pluck('ogloszenia.id')->all(),
            $userB->ulubioneOgloszenia()->pluck('ogloszenia.id')->all()
        );
        $noweOgloszenie = Ogloszenie::whereNotIn('id', $existingIds)
            ->where('aktywne', true)
            ->firstOrFail();

        Sanctum::actingAs($userA);

        // Dodanie nowego ulubionego -> 201
        $createResponse = $this->postJson("/api/ulubione/{$noweOgloszenie->id}");
        $createResponse->assertCreated()
            ->assertJsonPath('ogloszenie_id', $noweOgloszenie->id)
            ->assertJsonPath('data.id', $noweOgloszenie->id);

        $ulubioneId = $createResponse->json('ulubione_id');

        $this->assertDatabaseHas('ulubione', [
            'id' => $ulubioneId,
            'uzytkownik_id' => $userA->id,
            'ogloszenie_id' => $noweOgloszenie->id,
        ]);

        // Ponowne dodanie tej samej oferty nie dubluje rekordu -> 200
        $this->postJson("/api/ulubione/{$noweOgloszenie->id}")
            ->assertOk()
            ->assertJsonPath('ulubione_id', $ulubioneId);

        $this->assertSame(
            1,
            Ulubione::where('uzytkownik_id', $userA->id)
                ->where('ogloszenie_id', $noweOgloszenie->id)
                ->count()
        );

        // Sprawdzenie UlubionePolicy (User B nie ma prawa usunac rekordu Usera A)
        $ulubioneRecord = Ulubione::findOrFail($ulubioneId);
        $this->assertFalse(Gate::forUser($userB)->allows('delete', $ulubioneRecord));
        $this->assertTrue(Gate::forUser($userA)->allows('delete', $ulubioneRecord));

        // User B nie usuwa ulubionego Usera A
        Sanctum::actingAs($userB);
        $this->deleteJson("/api/ulubione/{$noweOgloszenie->id}")->assertNotFound();

        // Nieaktywna cudza oferta -> 404 przy probie dodania
        $nieaktywne = Ogloszenie::where('uzytkownik_id', '!=', $userB->id)->firstOrFail();
        $nieaktywne->update(['aktywne' => false]);
        $this->postJson("/api/ulubione/{$nieaktywne->id}")->assertNotFound();

        // User A usuwa swoje ulubione -> 204
        Sanctum::actingAs($userA);
        $this->deleteJson("/api/ulubione/{$noweOgloszenie->id}")->assertNoContent();
        $this->assertDatabaseMissing('ulubione', ['id' => $ulubioneId]);
        $this->deleteJson("/api/ulubione/{$noweOgloszenie->id}")->assertNotFound();
    }
}
