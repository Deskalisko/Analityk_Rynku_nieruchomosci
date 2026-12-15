<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class OgloszenieIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'cena_min' => ['nullable', 'numeric', 'gte:0'],
            'cena_max' => ['nullable', 'numeric', 'gte:0'],
            'metraz_min' => ['nullable', 'numeric', 'gt:0'],
            'metraz_max' => ['nullable', 'numeric', 'gt:0'],
            'liczba_pokoi' => ['nullable', 'integer', 'min:1', 'max:20'],
            'liczba_pokoi_min' => ['nullable', 'integer', 'min:1', 'max:20'],
            'liczba_pokoi_max' => ['nullable', 'integer', 'min:1', 'max:20'],
            'osiedle_id' => ['nullable', 'integer', 'exists:osiedla,id'],
            'spoldzielnia_id' => ['nullable', 'integer', 'exists:spoldzielnie,id'],
            'uzytkownik_id' => ['nullable', 'integer', 'exists:uzytkownicy,id'],
            'klastr_id' => ['nullable', 'integer', 'in:-1,0,1,2'],
            'aktywne' => ['nullable', 'boolean'],
            'wszystkie' => ['nullable', 'boolean'],
            'q' => ['nullable', 'string', 'max:120'],
            'szukaj' => ['nullable', 'string', 'max:120'],
            'sort_by' => ['nullable', 'in:cena,metraz,created_at,liczba_pokoi,id'],
            'sort_dir' => ['nullable', 'in:asc,desc'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $this->sprawdzZakres($validator, 'cena_min', 'cena_max', 'Pole cena_max nie może być mniejsze niż cena_min.');
                $this->sprawdzZakres($validator, 'metraz_min', 'metraz_max', 'Pole metraz_max nie może być mniejsze niż metraz_min.');
                $this->sprawdzZakres($validator, 'liczba_pokoi_min', 'liczba_pokoi_max', 'Pole liczba_pokoi_max nie może być mniejsze niż liczba_pokoi_min.');
            },
        ];
    }

    private function sprawdzZakres(Validator $validator, string $minKey, string $maxKey, string $message): void
    {
        $min = $this->input($minKey);
        $max = $this->input($maxKey);

        if ($min !== null && $min !== '' && $max !== null && $max !== '' && is_numeric($min) && is_numeric($max)) {
            if ((float) $max < (float) $min) {
                $validator->errors()->add($maxKey, $message);
            }
        }
    }
}
