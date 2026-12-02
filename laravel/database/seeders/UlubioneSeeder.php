<?php

namespace Database\Seeders;

use App\Models\Ogloszenie;
use App\Models\User;
use Illuminate\Database\Seeder;

class UlubioneSeeder extends Seeder
{
    public function run(): void
    {
        $ogloszeniaIds = Ogloszenie::orderBy('id')->limit(40)->pluck('id')->values();
        if ($ogloszeniaIds->isEmpty()) {
            return;
        }

        $users = User::where('rola', 'user')->get();
        foreach ($users as $index => $user) {
            $wybrane = $ogloszeniaIds->slice($index * 3, 4)->values()->all();
            if (! empty($wybrane)) {
                $user->ulubioneOgloszenia()->syncWithoutDetaching($wybrane);
            }
        }
    }
}
