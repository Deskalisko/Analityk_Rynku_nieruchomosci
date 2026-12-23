<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $this->call([
            OsiedlaSeeder::class,
            SpoldzielnieSeeder::class,
            UzytkownicySeeder::class,
            OgloszeniaSeeder::class,
            OgloszeniaGaleriaSeeder::class,
            ZgloszeniaCzynszuSeeder::class,
            UlubioneSeeder::class,
        ]);
    }
}
