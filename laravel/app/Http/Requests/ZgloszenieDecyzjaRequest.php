<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ZgloszenieDecyzjaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'komentarz' => ['nullable', 'string', 'max:500'],
        ];
    }
}
