<?php

namespace Tests\Feature;

use App\Models\Ogloszenie;
use App\Models\Osiedle;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OgloszeniaObrazkiApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_upload_podmiana_i_usuwanie_obrazka_przez_wlasciciela_i_admina(): void
    {
        Storage::fake('public');
        $this->seed();

        $users = User::where('rola', 'user')->orderBy('id')->get();
        $userA = $users[0];
        $userB = $users[1];
        $admin = User::where('rola', 'admin')->firstOrFail();

        $ogloszenie = Ogloszenie::where('uzytkownik_id', $userA->id)->firstOrFail();

        $plikJpg = UploadedFile::fake()->image('mieszkanie.png', 800, 600);

        // Gosc nie moze wgrywac ani usuwac obrazka
        $this->postJson("/api/ogloszenia/{$ogloszenie->id}/obrazek", ['obrazek' => $plikJpg])
            ->assertUnauthorized();
        $this->deleteJson("/api/ogloszenia/{$ogloszenie->id}/obrazek")
            ->assertUnauthorized();

        // User B nie moze modyfikowac cudzego obrazka (ochrona IDOR)
        Sanctum::actingAs($userB);
        $this->postJson("/api/ogloszenia/{$ogloszenie->id}/obrazek", ['obrazek' => $plikJpg])
            ->assertForbidden();
        $this->deleteJson("/api/ogloszenia/{$ogloszenie->id}/obrazek")
            ->assertForbidden();

        // User A wgrywa pierwszy obrazek
        Sanctum::actingAs($userA);
        $uploadResponse = $this->postJson("/api/ogloszenia/{$ogloszenie->id}/obrazek", [
            'obrazek' => $plikJpg,
        ]);

        $uploadResponse->assertOk()
            ->assertJsonPath('data.id', $ogloszenie->id);

        $path1 = $uploadResponse->json('obrazek');
        $url1 = $uploadResponse->json('obrazek_url');
        $this->assertStringStartsWith('ogloszenia/', $path1);
        $this->assertStringContainsString('/storage/ogloszenia/', $url1);
        Storage::disk('public')->assertExists($path1);

        // User A podmienia obrazek na PNG -> stary plik znika
        $plikPng = UploadedFile::fake()->image('salon.png', 1024, 768);
        $replaceResponse = $this->postJson("/api/ogloszenia/{$ogloszenie->id}/obrazek", [
            'obrazek' => $plikPng,
        ])->assertOk();

        $path2 = $replaceResponse->json('obrazek');
        $this->assertNotSame($path1, $path2);
        Storage::disk('public')->assertExists($path2);
        Storage::disk('public')->assertMissing($path1);

        // User A usuwa obrazek
        $this->deleteJson("/api/ogloszenia/{$ogloszenie->id}/obrazek")
            ->assertOk()
            ->assertJsonPath('data.obrazek', null)
            ->assertJsonPath('data.obrazek_url', null);

        Storage::disk('public')->assertMissing($path2);

        // Admin moze wgrac i usunac obrazek na cudzym ogloszeniu
        Sanctum::actingAs($admin);
        $adminUpload = $this->postJson("/api/ogloszenia/{$ogloszenie->id}/obrazek", [
            'obrazek' => UploadedFile::fake()->image('admin.png', 640, 480),
        ])->assertOk();

        $adminPath = $adminUpload->json('obrazek');
        Storage::disk('public')->assertExists($adminPath);

        $this->deleteJson("/api/ogloszenia/{$ogloszenie->id}/obrazek")
            ->assertOk()
            ->assertJsonPath('data.obrazek', null);

        Storage::disk('public')->assertMissing($adminPath);
    }

    public function test_walidacja_uploadu_obrazka_mime_i_rozmiar(): void
    {
        Storage::fake('public');
        $this->seed();

        $user = User::where('rola', 'user')->firstOrFail();
        $ogloszenie = Ogloszenie::where('uzytkownik_id', $user->id)->firstOrFail();
        $osiedle = Osiedle::firstOrFail();

        Sanctum::actingAs($user);

        // Brak pliku
        $this->postJson("/api/ogloszenia/{$ogloszenie->id}/obrazek", [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['obrazek']);

        // PDF zamiast obrazu
        $this->postJson("/api/ogloszenia/{$ogloszenie->id}/obrazek", [
            'obrazek' => UploadedFile::fake()->create('dokument.pdf', 100, 'application/pdf'),
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['obrazek']);

        // GIF nie jest na liscie dozwolonych formatow
        $this->postJson("/api/ogloszenia/{$ogloszenie->id}/obrazek", [
            'obrazek' => UploadedFile::fake()->create('anim.gif', 100, 'image/gif'),
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['obrazek']);

        // Za duzy obrazek (> 2048 KB)
        $this->postJson("/api/ogloszenia/{$ogloszenie->id}/obrazek", [
            'obrazek' => UploadedFile::fake()->image('duze.png')->size(2500),
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['obrazek']);

        // Proba wstrzykniecia sciezki lokalnej jako string zamiast URL przy tworzeniu ogloszenia
        $this->postJson('/api/ogloszenia', [
            'osiedle_id' => $osiedle->id,
            'tytul' => 'Oferta z niepoprawnym obrazkiem',
            'cena' => 450000,
            'metraz' => 48,
            'liczba_pokoi' => 2,
            'obrazek' => '../../.env',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['obrazek']);
    }

    public function test_upload_przy_tworzeniu_i_sprzatanie_pliku_przy_usunieciu_ogloszenia(): void
    {
        Storage::fake('public');
        $this->seed();

        $user = User::where('rola', 'user')->firstOrFail();
        $osiedle = Osiedle::firstOrFail();

        Sanctum::actingAs($user);

        $createResponse = $this->postJson('/api/ogloszenia', [
            'osiedle_id' => $osiedle->id,
            'tytul' => 'Mieszkanie ze zdjęciem z formularza',
            'cena' => 520000,
            'metraz' => 50,
            'liczba_pokoi' => 2,
            'obrazek' => UploadedFile::fake()->image('start.png', 800, 600),
        ]);

        $createResponse->assertCreated();
        $id = $createResponse->json('data.id');
        $path = $createResponse->json('data.obrazek');
        $url = $createResponse->json('data.obrazek_url');

        $this->assertStringStartsWith('ogloszenia/', $path);
        $this->assertStringContainsString('/storage/ogloszenia/', $url);
        Storage::disk('public')->assertExists($path);

        $this->deleteJson("/api/ogloszenia/{$id}")->assertNoContent();
        Storage::disk('public')->assertMissing($path);
    }
}
