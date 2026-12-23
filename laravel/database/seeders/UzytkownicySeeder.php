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
                'telefon' => '+48 601 234 567',
                'password' => Hash::make('Admin123!'),
                'rola' => 'admin',
            ],
            [
                'name' => 'Jan Kowalski',
                'email' => 'user@analityk.pl',
                'telefon' => '+48 602 345 678',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
            [
                'name' => 'Anna Nowak',
                'email' => 'anna@analityk.pl',
                'telefon' => '+48 603 456 789',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
            [
                'name' => 'Piotr Wiśniewski',
                'email' => 'piotr@analityk.pl',
                'telefon' => '+48 604 567 890',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
            [
                'name' => 'Katarzyna Zielińska',
                'email' => 'katarzyna@analityk.pl',
                'telefon' => '+48 605 678 901',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
            [
                'name' => 'Tomasz Lewandowski',
                'email' => 'tomasz@analityk.pl',
                'telefon' => '+48 606 789 012',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
            [
                'name' => 'Magdalena Kamińska',
                'email' => 'magda@analityk.pl',
                'telefon' => '+48 607 890 123',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
            [
                'name' => 'Michał Szymański',
                'email' => 'michal@analityk.pl',
                'telefon' => '+48 608 901 234',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
            [
                'name' => 'Karolina Dąbrowska',
                'email' => 'karolina@analityk.pl',
                'telefon' => '+48 609 012 345',
                'password' => Hash::make('User123!'),
                'rola' => 'user',
            ],
        ];

        foreach ($konta as $konto) {
            $istniejacy = User::where('email', $konto['email'])->first();

            if ($istniejacy) {
                if (empty($istniejacy->telefon)) {
                    $istniejacy->update(['telefon' => $konto['telefon']]);
                }

                continue;
            }

            User::create([
                'name' => $konto['name'],
                'email' => $konto['email'],
                'telefon' => $konto['telefon'],
                'email_verified_at' => now(),
                'password' => $konto['password'],
                'rola' => $konto['rola'],
                'totp_secret' => null,
                'totp_enabled' => false,
                'zablokowany' => false,
            ]);
        }
    }
}
