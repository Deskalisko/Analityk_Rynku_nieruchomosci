<?php

namespace App\Policies;

use App\Models\Ulubione;
use App\Models\User;

class UlubionePolicy
{
    public function delete(User $user, Ulubione $ulubione): bool
    {
        return $user->id === $ulubione->uzytkownik_id;
    }
}