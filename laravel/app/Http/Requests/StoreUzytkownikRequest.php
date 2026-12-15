<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

class StoreUzytkownikRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:uzytkownicy,email'],
            'password' => ['required', 'string', 'confirmed', Password::min(8)],
            'rola' => ['required', 'in:admin,user'],
            'zablokowany' => ['sometimes', 'boolean'],
        ];
    }
}
