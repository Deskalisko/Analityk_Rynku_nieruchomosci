<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Requests\Auth\UpdateProfileRequest;
use App\Http\Requests\Auth\VerifyTotpRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use PragmaRX\Google2FA\Google2FA;

class AuthController extends Controller
{
    public function __construct(
        private readonly Google2FA $google2fa = new Google2FA()
    ) {}

    /**
     * #31 Rejestracja nowego użytkownika
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        $telefonRaw = $request->validated('telefon');
        $telefon = is_string($telefonRaw) && trim($telefonRaw) !== '' ? trim($telefonRaw) : null;

        $user = User::create([
            'name' => $request->validated('name'),
            'email' => $request->validated('email'),
            'telefon' => $telefon,
            'password' => $request->validated('password'),
            'rola' => 'user',
            'totp_enabled' => false,
            'zablokowany' => false,
        ]);

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Rejestracja zakończona sukcesem.',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'telefon' => $user->telefon,
                'rola' => $user->rola,
                'totp_enabled' => $user->totp_enabled,
                'zablokowany' => $user->zablokowany,
            ],
            'token' => $token,
        ], 201);
    }

    /**
     * #31 & #33 Logowanie (z obsługą 2FA TOTP)
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::where('email', $request->validated('email'))->first();

        if (! $user || ! Hash::check($request->validated('password'), $user->password)) {
            return response()->json([
                'message' => 'Nieprawidłowy adres e-mail lub hasło.',
            ], 401);
        }

        if ($user->isBlocked()) {
            return response()->json([
                'message' => 'Twoje konto zostało zablokowane przez administratora.',
            ], 403);
        }

        if ($user->totp_enabled) {
            $totpCode = $request->validated('totp_code');

            if (! $totpCode) {
                return response()->json([
                    'message' => 'Wymagany 6-cyfrowy kod uwierzytelniający TOTP.',
                    'requires_2fa' => true,
                ], 202);
            }

            if (! $user->totp_secret || ! $this->google2fa->verifyKey($user->totp_secret, $totpCode)) {
                return response()->json([
                    'message' => 'Nieprawidłowy kod uwierzytelniający TOTP.',
                    'requires_2fa' => true,
                ], 422);
            }
        }

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Zalogowano pomyślnie.',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'telefon' => $user->telefon,
                'rola' => $user->rola,
                'totp_enabled' => $user->totp_enabled,
                'zablokowany' => $user->zablokowany,
            ],
            'token' => $token,
        ]);
    }

    /**
     * #31 Wylogowanie
     */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Wylogowano pomyślnie.',
        ]);
    }

    /**
     * #32 Generowanie tokenu resetu hasła
     */
    public function forgotPassword(ForgotPasswordRequest $request): JsonResponse
    {
        $email = $request->validated('email');
        $user = User::where('email', $email)->first();

        if (! $user) {
            return response()->json([
                'message' => 'Jeśli podany adres e-mail istnieje w bazie, wysłaliśmy instrukcję resetu hasła.',
            ]);
        }

        $plainToken = Str::random(64);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $email],
            [
                'token' => Hash::make($plainToken),
                'created_at' => now(),
            ]
        );

        $frontendUrl = rtrim(config('app.frontend_url', 'http://localhost:5173'), '/');
        $resetLink = "{$frontendUrl}/reset-password?token={$plainToken}&email=" . urlencode($email);

        if (app()->environment(['local', 'development', 'testing'])) {
            Log::info('RESET HASŁA (DEV)', [
                'email' => $email,
                'token' => $plainToken,
                'link' => $resetLink,
            ]);
        }

        Mail::raw(
            "Otrzymaliśmy prośbę o reset hasła.\nToken: {$plainToken}\nLink do zmiany hasła: {$resetLink}\nLink wygasa za 60 minut.",
            function ($message) use ($email) {
                $message->to($email)->subject('Reset hasła - Analityk Rynku Nieruchomości');
            }
        );

        return response()->json([
            'message' => 'Jeśli podany adres e-mail istnieje w bazie, wysłaliśmy instrukcję resetu hasła.',
            ...app()->environment(['local', 'development']) ? [
                'dev_token' => $plainToken,
                'dev_link' => $resetLink,
            ] : [],
        ]);
    }

    /**
     * #32 Zmiana hasła przy użyciu tokenu
     */
    public function resetPassword(ResetPasswordRequest $request): JsonResponse
    {
        $email = $request->validated('email');
        $token = $request->validated('token');

        $record = DB::table('password_reset_tokens')->where('email', $email)->first();

        if (! $record || ! Hash::check($token, $record->token)) {
            return response()->json([
                'message' => 'Nieprawidłowy lub nieaktualny token resetu hasła.',
            ], 422);
        }

        if (Carbon::parse($record->created_at)->addMinutes(60)->isPast()) {
            DB::table('password_reset_tokens')->where('email', $email)->delete();

            return response()->json([
                'message' => 'Token resetu hasła wygasł. Wygeneruj nowy.',
            ], 422);
        }

        $user = User::where('email', $email)->firstOrFail();
        $user->update([
            'password' => $request->validated('password'),
        ]);

        DB::table('password_reset_tokens')->where('email', $email)->delete();
        $user->tokens()->delete();

        return response()->json([
            'message' => 'Hasło zostało pomyślnie zmienione. Możesz się teraz zalogować.',
        ]);
    }

    /**
     * #59 Aktualizacja danych profilu zalogowanego użytkownika
     */
    public function updateProfile(UpdateProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $newPassword = $request->validated('password');

        if ($newPassword) {
            $currentPassword = (string) $request->validated('current_password');
            if (! Hash::check($currentPassword, $user->password)) {
                return response()->json([
                    'message' => 'Nieprawidłowe obecne hasło.',
                    'errors' => [
                        'current_password' => ['Nieprawidłowe obecne hasło.'],
                    ],
                ], 422);
            }
        }

        $payload = [
            'name' => $request->validated('name'),
            'email' => $request->validated('email'),
        ];

        if ($request->exists('telefon')) {
            $telefonRaw = $request->validated('telefon');
            $payload['telefon'] = is_string($telefonRaw) && trim($telefonRaw) !== '' ? trim($telefonRaw) : null;
        }

        if ($newPassword) {
            $payload['password'] = $newPassword;
        }

        $user->update($payload);

        if ($newPassword) {
            $currentTokenId = $user->currentAccessToken()?->id;
            $tokensQuery = $user->tokens();
            if ($currentTokenId !== null) {
                $tokensQuery->where('id', '!=', $currentTokenId);
            }
            $tokensQuery->delete();
        }

        return response()->json([
            'message' => 'Dane konta zostały zaktualizowane.',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'telefon' => $user->telefon,
                'rola' => $user->rola,
                'totp_enabled' => $user->totp_enabled,
                'zablokowany' => $user->zablokowany,
            ],
        ]);
    }

    /**
     * #33 Wygenerowanie sekretu TOTP oraz linku QR (otpauth://totp/...)
     */
    public function setupTotp(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->totp_enabled) {
            return response()->json([
                'message' => 'Uwierzytelnianie dwuskładnikowe (2FA) jest już aktywne.',
            ], 400);
        }

        $secret = $this->google2fa->generateSecretKey();
        $issuer = config('app.name', 'AnalitykNieruchomosci');

        $user->update([
            'totp_secret' => $secret,
            'totp_enabled' => false,
        ]);

        $qrCodeUrl = $this->google2fa->getQRCodeUrl(
            $issuer,
            $user->email,
            $secret
        );

        return response()->json([
            'secret' => $secret,
            'qr_code_url' => $qrCodeUrl,
        ]);
    }

    /**
     * #33 Aktywacja TOTP po wpisaniu pierwszego 6-cyfrowego kodu
     */
    public function enableTotp(VerifyTotpRequest $request): JsonResponse
    {
        $user = $request->user();

        if (! $user->totp_secret) {
            return response()->json([
                'message' => 'Najpierw wygeneruj sekret TOTP.',
            ], 400);
        }

        if ($user->totp_enabled) {
            return response()->json([
                'message' => 'Uwierzytelnianie 2FA jest już aktywne.',
            ], 400);
        }

        if (! $this->google2fa->verifyKey($user->totp_secret, $request->validated('code'))) {
            return response()->json([
                'message' => 'Nieprawidłowy 6-cyfrowy kod. Spróbuj ponownie.',
            ], 422);
        }

        $user->update([
            'totp_enabled' => true,
        ]);

        return response()->json([
            'message' => 'Uwierzytelnianie dwuskładnikowe (2FA) zostało aktywowane.',
            'totp_enabled' => true,
        ]);
    }

    /**
     * #33 Wyłączenie TOTP po potwierdzeniu aktualnym kodem
     */
    public function disableTotp(VerifyTotpRequest $request): JsonResponse
    {
        $user = $request->user();

        if (! $user->totp_enabled || ! $user->totp_secret) {
            return response()->json([
                'message' => 'Uwierzytelnianie 2FA nie jest aktywne.',
            ], 400);
        }

        if (! $this->google2fa->verifyKey($user->totp_secret, $request->validated('code'))) {
            return response()->json([
                'message' => 'Nieprawidłowy kod weryfikacyjny.',
            ], 422);
        }

        $user->update([
            'totp_secret' => null,
            'totp_enabled' => false,
        ]);

        return response()->json([
            'message' => 'Uwierzytelnianie dwuskładnikowe (2FA) zostało wyłączone.',
            'totp_enabled' => false,
        ]);
    }
}