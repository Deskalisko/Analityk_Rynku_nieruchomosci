<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateOgloszenieRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'osiedle_id' => ['sometimes', 'required', 'integer', 'exists:osiedla,id'],
            'spoldzielnia_id' => ['sometimes', 'nullable', 'integer', 'exists:spoldzielnie,id'],
            'tytul' => ['sometimes', 'required', 'string', 'min:3', 'max:255'],
            'opis' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'telefon_kontaktowy' => ['sometimes', 'nullable', 'string', 'max:30', 'regex:/^[0-9+\s\-()]{6,30}$/'],
            'zapisz_telefon_w_profilu' => ['sometimes', 'boolean'],
            'cena' => ['sometimes', 'required', 'numeric', 'gt:0', 'max:100000000'],
            'metraz' => ['sometimes', 'required', 'numeric', 'gt:0', 'max:10000'],
            'liczba_pokoi' => ['sometimes', 'required', 'integer', 'min:1', 'max:20'],
            'czynsz' => ['sometimes', 'nullable', 'numeric', 'gte:0', 'max:100000'],
            'pietro' => ['sometimes', 'nullable', 'integer', 'min:-2', 'max:100'],
            'rok_budowy' => ['sometimes', 'nullable', 'integer', 'min:1800', 'max:' . ((int) date('Y') + 5)],
            'lat' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'lon' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
            'obrazek' => $this->hasFile('obrazek')
                ? ['sometimes', 'nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048']
                : ['sometimes', 'nullable', 'url:http,https', 'max:1000'],
            'usun_obrazek' => ['sometimes', 'boolean'],
            'aktywne' => ['sometimes', 'boolean'],
        ];
    }
}
