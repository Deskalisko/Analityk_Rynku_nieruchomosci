<?php

namespace Database\Seeders;

use App\Models\Osiedle;
use App\Models\Spoldzielnia;
use App\Models\User;
use App\Models\ZgloszenieCzynszu;
use Illuminate\Database\Seeder;

class ZgloszeniaCzynszuSeeder extends Seeder
{
    public function run(): void
    {
        if (ZgloszenieCzynszu::exists()) {
            return;
        }

        $users = User::where('rola', 'user')->get()->keyBy('email');
        $spoldzielnie = Spoldzielnia::all()->keyBy('skrot');
        $osiedla = Osiedle::all()->keyBy('nazwa');

        $defaultUser = $users->first() ?? User::first();
        if (! $defaultUser) {
            return;
        }

        $zgloszenia = [
            [
                'user_email' => 'user@analityk.pl',
                'spoldzielnia_skrot' => 'RSM',
                'osiedle_nazwa' => 'Baranówka',
                'nowa_stawka' => 10.35,
                'status' => 'oczekujace',
                'komentarz' => 'Podwyżka stawki eksploatacyjnej od nowego kwartału.',
                'data_zgloszenia' => now()->subDays(2),
            ],
            [
                'user_email' => 'anna@analityk.pl',
                'spoldzielnia_skrot' => 'SM Nowe Miasto',
                'osiedle_nazwa' => 'Nowe Miasto',
                'nowa_stawka' => 10.40,
                'status' => 'zatwierdzone',
                'komentarz' => 'Aktualizacja po uchwale walnego zgromadzenia.',
                'data_zgloszenia' => now()->subDays(10),
            ],
            [
                'user_email' => 'piotr@analityk.pl',
                'spoldzielnia_skrot' => 'SM Projektant',
                'osiedle_nazwa' => 'Projektant (Przybyszówka)',
                'nowa_stawka' => 9.95,
                'status' => 'oczekujace',
                'komentarz' => 'Nowy wykaz opłat na klatce schodowej.',
                'data_zgloszenia' => now()->subDays(1),
            ],
            [
                'user_email' => 'user@analityk.pl',
                'spoldzielnia_skrot' => 'MZBM Rzeszów',
                'osiedle_nazwa' => 'Śródmieście',
                'nowa_stawka' => 14.50,
                'status' => 'odrzucone',
                'komentarz' => 'Błędnie podana kwota wraz z ogrzewaniem.',
                'data_zgloszenia' => now()->subDays(15),
            ],
        ];

        foreach ($zgloszenia as $item) {
            $spoldzielnia = $spoldzielnie->get($item['spoldzielnia_skrot']);
            if (! $spoldzielnia) {
                continue;
            }

            $user = $users->get($item['user_email']) ?? $defaultUser;
            $osiedle = $osiedla->get($item['osiedle_nazwa']);

            ZgloszenieCzynszu::create([
                'uzytkownik_id' => $user->id,
                'spoldzielnia_id' => $spoldzielnia->id,
                'osiedle_id' => $osiedle?->id,
                'nowa_stawka' => $item['nowa_stawka'],
                'status' => $item['status'],
                'komentarz' => $item['komentarz'],
                'data_zgloszenia' => $item['data_zgloszenia'],
            ]);
        }
    }
}
