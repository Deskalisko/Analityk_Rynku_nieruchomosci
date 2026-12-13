<?php

namespace App\Policies;

use App\Models\Ogloszenie;
use App\Models\User;

class OgloszeniePolicy
{
    public function update(User $user, Ogloszenie $ogloszenie): bool
    {
        return $user->isAdmin() || $user->id === $ogloszenie->uzytkownik_id;
    }

    public function delete(User $user, Ogloszenie $ogloszenie): bool
    {
        return $user->isAdmin() || $user->id === $ogloszenie->uzytkownik_id;
    }
}