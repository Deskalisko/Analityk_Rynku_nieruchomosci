<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreSpoldzielniaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nazwa' => ['required', 'string', 'max:150', 'unique:spoldzielnie,nazwa'],
            'skrot' => ['nullable', 'string', 'max:50'],
            'aktualny_czynsz_m2' => ['required', 'numeric', 'gt:0', 'max:200'],
            'strona_www' => ['nullable', 'url', 'max:255'],
            'osiedla_ids' => ['nullable', 'array'],
            'osiedla_ids.*' => ['integer', 'exists:osiedla,id'],
        ];
    }
}
