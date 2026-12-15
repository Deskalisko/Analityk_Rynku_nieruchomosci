<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class UpdateUzytkownikRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $userId = $this->route('uzytkownik')?->id;

        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => [
                'sometimes',
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('uzytkownicy', 'email')->ignore($userId),
            ],
            'password' => ['sometimes', 'nullable', 'string', 'confirmed', Password::min(8)],
            'rola' => ['sometimes', 'required', 'in:admin,user'],
            'zablokowany' => ['sometimes', 'boolean'],
        ];
    }
}
