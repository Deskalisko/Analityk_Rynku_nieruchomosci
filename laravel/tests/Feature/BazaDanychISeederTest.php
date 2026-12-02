<?php

namespace Tests\Feature;

use App\Models\Ogloszenie;
use App\Models\Osiedle;
use App\Models\Spoldzielnia;
use App\Models\User;
use App\Models\ZgloszenieCzynszu;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class BazaDanychISeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_migracje_tworza_wszystkie_wymagane_tabele(): void
    {
        $wymaganeTabele = [
            'uzytkownicy',
            'password_reset_tokens',
            'personal_access_tokens',
            'osiedla',
            'spoldzielnie',
            'osiedla_spoldzielnie',
            'ogloszenia',
            'ulubione',
            'zgloszenia_czynszu',
        ];

        foreach ($wymaganeTabele as $tabela) {
            $this->assertTrue(Schema::hasTable($tabela), "Brak tabeli {$tabela}");
        }
    }

    public function test_seedery_zasilaja_baze_danymi_rzeszowa(): void
    {
        $this->seed();

        $this->assertSame(12, Osiedle::count());
        $this->assertSame(5, Spoldzielnia::count());
        $this->assertSame(1, User::where('rola', 'admin')->count());
        $this->assertSame(8, User::where('rola', 'user')->count());
        $this->assertSame(150, Ogloszenie::count());
        $this->assertSame(4, ZgloszenieCzynszu::count());

        $this->assertGreaterThan(0, Ogloszenie::whereNull('spoldzielnia_id')->count());
        $this->assertGreaterThan(0, Ogloszenie::whereNotNull('spoldzielnia_id')->count());
        $this->assertSame(0, Ogloszenie::where('obrazek', 'like', '%picsum.photos%')->count());
        $wikimediaCount = Ogloszenie::where(function ($query) {
            $query->where('obrazek', 'like', 'https://upload.wikimedia.org/%')
                ->orWhere('obrazek', 'like', 'https://thumb.wikimedia.org/%');
        })->count();
        $this->assertSame(150, $wikimediaCount);
        $this->assertSame(150, Ogloszenie::distinct('obrazek')->count('obrazek'));
        $this->assertSame(8, Ogloszenie::distinct('uzytkownik_id')->count('uzytkownik_id'));
    }

    public function test_relacje_eloquent_i_idempotentnosc_seederow(): void
    {
        $this->seed();
        $this->seed();

        $this->assertSame(150, Ogloszenie::count());
        $this->assertSame(4, ZgloszenieCzynszu::count());

        $ogloszenie = Ogloszenie::with(['uzytkownik', 'osiedle', 'spoldzielnia'])->first();
        $this->assertNotNull($ogloszenie);
        $this->assertNotNull($ogloszenie->uzytkownik);
        $this->assertNotNull($ogloszenie->osiedle);

        $osiedle = Osiedle::with('spoldzielnie')->first();
        $this->assertGreaterThan(0, $osiedle->spoldzielnie->count());

        $user = User::where('rola', 'user')->first();
        $this->assertGreaterThan(0, $user->ulubioneOgloszenia()->count());

        $zgloszenie = ZgloszenieCzynszu::with(['uzytkownik', 'spoldzielnia', 'osiedle'])->first();
        $this->assertNotNull($zgloszenie->spoldzielnia);
    }
}
