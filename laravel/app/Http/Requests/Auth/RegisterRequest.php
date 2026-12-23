<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class RegisterRequest extends FormRequest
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
            'telefon' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+\s\-()]{6,30}$/'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ];
    }
}