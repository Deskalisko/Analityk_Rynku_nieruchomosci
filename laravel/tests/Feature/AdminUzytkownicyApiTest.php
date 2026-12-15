<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AdminUzytkownicyApiTest extends TestCase
{
    use RefreshDatabase;

    private function createAdminAndToken(): array
    {
        $admin = User::factory()->create([
            'name' => 'Administrator',
            'email' => 'admin@analityk.pl',
            'password' => Hash::make('Admin123!'),
            'rola' => 'admin',
            'zablokowany' => false,
        ]);

        return [$admin, $admin->createToken('auth_token')->plainTextToken];
    }

    public function test_tylko_admin_ma_dostep_do_crud_uzytkownikow(): void
    {
        $user = User::factory()->create(['rola' => 'user']);
        $userToken = $user->createToken('auth_token')->plainTextToken;

        $this->getJson('/api/admin/uzytkownicy')->assertUnauthorized();
        $this->postJson('/api/admin/uzytkownicy', [])->assertUnauthorized();

        $this->withToken($userToken)->getJson('/api/admin/uzytkownicy')->assertForbidden();
        $this->withToken($userToken)->getJson("/api/admin/uzytkownicy/{$user->id}")->assertForbidden();
        $this->withToken($userToken)->patchJson("/api/admin/uzytkownicy/{$user->id}/rola", ['rola' => 'admin'])->assertForbidden();
        $this->withToken($userToken)->patchJson("/api/admin/uzytkownicy/{$user->id}/blokada", ['zablokowany' => true])->assertForbidden();
        $this->withToken($userToken)->deleteJson("/api/admin/uzytkownicy/{$user->id}")->assertForbidden();
    }

    public function test_lista_uzytkownikow_sfwp_i_szczegoly(): void
    {
        [$admin, $adminToken] = $this->createAdminAndToken();

        User::factory()->create([
            'name' => 'Jan Kowalski',
            'email' => 'jan@analityk.pl',
            'rola' => 'user',
            'zablokowany' => false,
        ]);
        User::factory()->blocked()->create([
            'name' => 'Zablokowany Marek',
            'email' => 'marek@analityk.pl',
            'rola' => 'user',
        ]);

        $this->withToken($adminToken)
            ->getJson('/api/admin/uzytkownicy?rola=user&zablokowany=true&q=marek&sort_by=name&sort_dir=asc&per_page=5')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.email', 'marek@analityk.pl')
            ->assertJsonPath('data.0.zablokowany', true)
            ->assertJsonStructure([
                'data' => [
                    '*' => [
                        'id',
                        'name',
                        'email',
                        'rola',
                        'zablokowany',
                        'totp_enabled',
                        'ogloszenia_count',
                        'ulubione_count',
                        'zgloszenia_czynszu_count',
                    ],
                ],
                'links',
                'meta',
            ]);

        $this->withToken($adminToken)
            ->getJson("/api/admin/uzytkownicy/{$admin->id}")
            ->assertOk()
            ->assertJsonPath('data.email', 'admin@analityk.pl');

        $this->withToken($adminToken)
            ->getJson('/api/admin/uzytkownicy/99999')
            ->assertNotFound();
    }

    public function test_admin_tworzy_edytuje_zmienia_role_i_usuwa_uzytkownika(): void
    {
        [, $adminToken] = $this->createAdminAndToken();

        $createResponse = $this->withToken($adminToken)
            ->postJson('/api/admin/uzytkownicy', [
                'name' => 'Nowy Konto',
                'email' => 'nowe.konto@analityk.pl',
                'password' => 'Haslo1234!',
                'password_confirmation' => 'Haslo1234!',
                'rola' => 'user',
            ]);

        $createResponse->assertCreated()
            ->assertJsonPath('data.email', 'nowe.konto@analityk.pl')
            ->assertJsonPath('data.rola', 'user')
            ->assertJsonPath('data.zablokowany', false);

        $userId = $createResponse->json('data.id');

        // Duplikat emaila i bledna rola -> 422
        $this->withToken($adminToken)
            ->postJson('/api/admin/uzytkownicy', [
                'name' => 'Duplikat',
                'email' => 'nowe.konto@analityk.pl',
                'password' => 'Haslo1234!',
                'password_confirmation' => 'Haslo1234!',
                'rola' => 'superadmin',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'rola']);

        // Edycja danych i zmiana roli
        $this->withToken($adminToken)
            ->putJson("/api/admin/uzytkownicy/{$userId}", [
                'name' => 'Zmienione Imie',
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Zmienione Imie');

        $this->withToken($adminToken)
            ->patchJson("/api/admin/uzytkownicy/{$userId}/rola", [
                'rola' => 'admin',
            ])
            ->assertOk()
            ->assertJsonPath('data.rola', 'admin');

        $this->assertDatabaseHas('uzytkownicy', [
            'id' => $userId,
            'name' => 'Zmienione Imie',
            'rola' => 'admin',
        ]);

        // Usuniecie innego konta -> 204
        $this->withToken($adminToken)
            ->deleteJson("/api/admin/uzytkownicy/{$userId}")
            ->assertNoContent();

        $this->assertDatabaseMissing('uzytkownicy', ['id' => $userId]);
    }

    public function test_blokowanie_uniewaznia_tokeny_i_blokuje_logowanie(): void
    {
        [, $adminToken] = $this->createAdminAndToken();

        $user = User::factory()->create([
            'email' => 'blokowany@analityk.pl',
            'password' => Hash::make('User1234!'),
            'rola' => 'user',
            'zablokowany' => false,
        ]);

        $userToken = $user->createToken('auth_token')->plainTextToken;

        $this->withToken($userToken)->getJson('/api/user')->assertOk();
        $this->app['auth']->forgetGuards();

        // Admin blokuje konto
        $this->withToken($adminToken)
            ->patchJson("/api/admin/uzytkownicy/{$user->id}/blokada", [
                'zablokowany' => true,
            ])
            ->assertOk()
            ->assertJsonPath('data.zablokowany', true);

        // Aktywny token zostal uniewazniony
        $this->assertDatabaseCount('personal_access_tokens', 1);
        $this->app['auth']->forgetGuards();
        $this->withToken($userToken)->getJson('/api/user')->assertUnauthorized();
        $this->app['auth']->forgetGuards();

        // Logowanie zablokowanego konta -> 403
        $this->postJson('/api/auth/login', [
            'email' => 'blokowany@analityk.pl',
            'password' => 'User1234!',
        ])->assertForbidden();

        // Odblokowanie i ponowne logowanie -> 200
        $this->withToken($adminToken)
            ->patchJson("/api/admin/uzytkownicy/{$user->id}/blokada", [
                'zablokowany' => false,
            ])
            ->assertOk()
            ->assertJsonPath('data.zablokowany', false);

        $this->postJson('/api/auth/login', [
            'email' => 'blokowany@analityk.pl',
            'password' => 'User1234!',
        ])->assertOk();
    }

    public function test_admin_nie_moze_usunac_zablokowac_ani_zdegradowac_wlasnego_konta(): void
    {
        [$admin, $adminToken] = $this->createAdminAndToken();

        $this->withToken($adminToken)
            ->deleteJson("/api/admin/uzytkownicy/{$admin->id}")
            ->assertUnprocessable();

        $this->withToken($adminToken)
            ->patchJson("/api/admin/uzytkownicy/{$admin->id}/blokada", [
                'zablokowany' => true,
            ])
            ->assertUnprocessable();

        $this->withToken($adminToken)
            ->patchJson("/api/admin/uzytkownicy/{$admin->id}/rola", [
                'rola' => 'user',
            ])
            ->assertUnprocessable();

        $this->withToken($adminToken)
            ->putJson("/api/admin/uzytkownicy/{$admin->id}", [
                'rola' => 'user',
            ])
            ->assertUnprocessable();

        $this->withToken($adminToken)
            ->putJson("/api/admin/uzytkownicy/{$admin->id}", [
                'zablokowany' => true,
            ])
            ->assertUnprocessable();

        $this->assertDatabaseHas('uzytkownicy', [
            'id' => $admin->id,
            'rola' => 'admin',
            'zablokowany' => false,
        ]);
    }
}
