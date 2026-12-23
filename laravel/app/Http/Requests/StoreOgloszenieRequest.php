<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreOgloszenieRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'osiedle_id' => ['required', 'integer', 'exists:osiedla,id'],
            'spoldzielnia_id' => ['nullable', 'integer', 'exists:spoldzielnie,id'],
            'tytul' => ['required', 'string', 'min:3', 'max:255'],
            'opis' => ['nullable', 'string', 'max:5000'],
            'telefon_kontaktowy' => ['sometimes', 'nullable', 'string', 'max:30', 'regex:/^[0-9+\s\-()]{6,30}$/'],
            'zapisz_telefon_w_profilu' => ['sometimes', 'boolean'],
            'cena' => ['required', 'numeric', 'gt:0', 'max:100000000'],
            'metraz' => ['required', 'numeric', 'gt:0', 'max:10000'],
            'liczba_pokoi' => ['required', 'integer', 'min:1', 'max:20'],
            'czynsz' => ['nullable', 'numeric', 'gte:0', 'max:100000'],
            'pietro' => ['nullable', 'integer', 'min:-2', 'max:100'],
            'rok_budowy' => ['nullable', 'integer', 'min:1800', 'max:' . ((int) date('Y') + 5)],
            'lat' => ['nullable', 'numeric', 'between:-90,90'],
            'lon' => ['nullable', 'numeric', 'between:-180,180'],
            'obrazek' => $this->hasFile('obrazek')
                ? ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048']
                : ['nullable', 'url:http,https', 'max:1000'],
            'aktywne' => ['sometimes', 'boolean'],
        ];
    }
}
