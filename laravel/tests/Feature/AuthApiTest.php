<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_rejestracja_logowanie_i_wylogowanie(): void
    {
        $registerResponse = $this->postJson('/api/auth/register', [
            'name' => 'Nowy Użytkownik',
            'email' => 'nowy@analityk.pl',
            'password' => 'Haslo123!',
            'password_confirmation' => 'Haslo123!',
        ]);

        $registerResponse->assertCreated()
            ->assertJsonPath('user.email', 'nowy@analityk.pl')
            ->assertJsonPath('user.rola', 'user')
            ->assertJsonStructure(['message', 'user', 'token']);

        $this->postJson('/api/auth/login', [
            'email' => 'nowy@analityk.pl',
            'password' => 'ZleHaslo123!',
        ])->assertUnauthorized();

        $loginResponse = $this->postJson('/api/auth/login', [
            'email' => 'nowy@analityk.pl',
            'password' => 'Haslo123!',
        ]);

        $loginResponse->assertOk()
            ->assertJsonPath('user.email', 'nowy@analityk.pl')
            ->assertJsonStructure(['message', 'user', 'token']);

        $token = $loginResponse->json('token');
        $tokenId = (int) explode('|', $token, 2)[0];

        $this->withToken($token)
            ->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('email', 'nowy@analityk.pl');

        $this->withToken($token)
            ->postJson('/api/auth/logout')
            ->assertOk();

        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => $tokenId,
        ]);
    }

    public function test_reset_hasla_i_wygasniecie_tokenu(): void
    {
        $this->seed();

        $email = 'user@analityk.pl';

        $this->postJson('/api/auth/forgot-password', [
            'email' => $email,
        ])->assertOk();

        $this->assertDatabaseHas('password_reset_tokens', [
            'email' => $email,
        ]);

        $expiredToken = 'wygasly-token-testowy-64-znaki-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
        DB::table('password_reset_tokens')->where('email', $email)->update([
            'token' => Hash::make($expiredToken),
            'created_at' => now()->subMinutes(61),
        ]);

        $this->postJson('/api/auth/reset-password', [
            'email' => $email,
            'token' => $expiredToken,
            'password' => 'NoweHaslo123!',
            'password_confirmation' => 'NoweHaslo123!',
        ])->assertUnprocessable();

        $this->assertDatabaseMissing('password_reset_tokens', [
            'email' => $email,
        ]);

        $validToken = 'aktualny-token-testowy-64-znaki-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
        DB::table('password_reset_tokens')->insert([
            'email' => $email,
            'token' => Hash::make($validToken),
            'created_at' => now(),
        ]);

        $this->postJson('/api/auth/reset-password', [
            'email' => $email,
            'token' => $validToken,
            'password' => 'NoweHaslo123!',
            'password_confirmation' => 'NoweHaslo123!',
        ])->assertOk();

        $this->postJson('/api/auth/login', [
            'email' => $email,
            'password' => 'NoweHaslo123!',
        ])->assertOk()
            ->assertJsonStructure(['token']);
    }

    public function test_totp_2fa_setup_enable_login_i_disable(): void
    {
        $this->seed();

        $loginResponse = $this->postJson('/api/auth/login', [
            'email' => 'user@analityk.pl',
            'password' => 'User123!',
        ])->assertOk();

        $token = $loginResponse->json('token');

        $setupResponse = $this->withToken($token)
            ->postJson('/api/auth/totp/setup')
            ->assertOk()
            ->assertJsonStructure(['secret', 'qr_code_url']);

        $secret = $setupResponse->json('secret');
        $this->assertStringStartsWith('otpauth://totp/', $setupResponse->json('qr_code_url'));

        $google2fa = new Google2FA();
        $otpCode = $google2fa->getCurrentOtp($secret);

        $this->withToken($token)
            ->postJson('/api/auth/totp/enable', [
                'code' => $otpCode,
            ])
            ->assertOk()
            ->assertJsonPath('totp_enabled', true);

        $this->postJson('/api/auth/login', [
            'email' => 'user@analityk.pl',
            'password' => 'User123!',
        ])->assertStatus(202)
            ->assertJsonPath('requires_2fa', true);

        $this->postJson('/api/auth/login', [
            'email' => 'user@analityk.pl',
            'password' => 'User123!',
            'totp_code' => '000000',
        ])->assertUnprocessable()
            ->assertJsonPath('requires_2fa', true);

        $freshOtp = $google2fa->getCurrentOtp($secret);

        $loginWith2fa = $this->postJson('/api/auth/login', [
            'email' => 'user@analityk.pl',
            'password' => 'User123!',
            'totp_code' => $freshOtp,
        ])->assertOk()
            ->assertJsonStructure(['token']);

        $newToken = $loginWith2fa->json('token');

        $this->withToken($newToken)
            ->postJson('/api/auth/totp/disable', [
                'code' => $google2fa->getCurrentOtp($secret),
            ])
            ->assertOk()
            ->assertJsonPath('totp_enabled', false);
    }

    public function test_edycja_danych_konta_i_zmiana_hasla(): void
    {
        $user = User::create([
            'name' => 'Jan Testowy',
            'email' => 'jan.profil@analityk.pl',
            'password' => 'Haslo123!',
            'rola' => 'user',
            'totp_enabled' => false,
            'zablokowany' => false,
        ]);

        $token = $user->createToken('auth_token')->plainTextToken;
        $otherToken = $user->createToken('other_device')->plainTextToken;

        $this->withToken($token)
            ->putJson('/api/user', [
                'name' => 'Jan Zmieniony',
                'email' => 'jan.zmieniony@analityk.pl',
                'telefon' => '+48 611 222 333',
                'rola' => 'admin',
            ])
            ->assertOk()
            ->assertJsonPath('user.name', 'Jan Zmieniony')
            ->assertJsonPath('user.email', 'jan.zmieniony@analityk.pl')
            ->assertJsonPath('user.telefon', '+48 611 222 333')
            ->assertJsonPath('user.rola', 'user');

        $this->withToken($token)
            ->putJson('/api/user', [
                'name' => 'Jan Zmieniony',
                'email' => 'jan.zmieniony@analityk.pl',
                'current_password' => 'ZleObecne123!',
                'password' => 'NoweHaslo123!',
                'password_confirmation' => 'NoweHaslo123!',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['current_password']);

        $this->withToken($token)
            ->putJson('/api/user', [
                'name' => 'Jan Zmieniony',
                'email' => 'jan.zmieniony@analityk.pl',
                'current_password' => 'Haslo123!',
                'password' => 'NoweHaslo123!',
                'password_confirmation' => 'NoweHaslo123!',
            ])
            ->assertOk();

        // Po zmianie hasła obecny token zostaje, a token z innego urządzenia jest unieważniony
        $this->assertSame(
            1,
            $user->tokens()->where('name', 'auth_token')->count()
        );
        $this->assertSame(
            0,
            $user->tokens()->where('name', 'other_device')->count()
        );
        $this->withToken($token)->getJson('/api/user')->assertOk();
        $this->assertNotEmpty($otherToken);

        $this->postJson('/api/auth/login', [
            'email' => 'jan.zmieniony@analityk.pl',
            'password' => 'NoweHaslo123!',
        ])->assertOk();
    }
}
