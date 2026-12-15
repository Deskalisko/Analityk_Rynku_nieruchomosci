<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UzytkownicySeeder extends Seeder
{
    public function run(): void
    {
        $konta = [
            [
                'name' => 'Administrator',
                'email' => 'admin@analityk.pl',
                'password' => Hash::make('Admin123!'),
                'rola' => 'admin',
            ],
            [
                'name' => 'Jan Kowalski',
                'email' => 'user@analityk.pl',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
            [
                'name' => 'Anna Nowak',
                'email' => 'anna@analityk.pl',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
            [
                'name' => 'Piotr Wiśniewski',
                'email' => 'piotr@analityk.pl',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
            [
                'name' => 'Katarzyna Zielińska',
                'email' => 'katarzyna@analityk.pl',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
            [
                'name' => 'Tomasz Lewandowski',
                'email' => 'tomasz@analityk.pl',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
            [
                'name' => 'Magdalena Kamińska',
                'email' => 'magda@analityk.pl',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
            [
                'name' => 'Michał Szymański',
                'email' => 'michal@analityk.pl',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
            [
                'name' => 'Karolina Dąbrowska',
                'email' => 'karolina@analityk.pl',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
        ];

        foreach ($konta as $konto) {
            User::updateOrCreate(
                ['email' => $konto['email']],
                [
                    'name' => $konto['name'],
                    'email_verified_at' => now(),
                    'password' => $konto['password'],
                    'rola' => $konto['rola'],
                    'totp_secret' => null,
                    'totp_enabled' => false,
                    'zablokowany' => false,
                ]
            );
        }
    }
}
