<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class ZgloszenieCzynszuIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['nullable', 'in:oczekujace,zatwierdzone,odrzucone'],
            'spoldzielnia_id' => ['nullable', 'integer', 'exists:spoldzielnie,id'],
            'osiedle_id' => ['nullable', 'integer', 'exists:osiedla,id'],
            'data_od' => ['nullable', 'date'],
            'data_do' => ['nullable', 'date', 'after_or_equal:data_od'],
            'stawka_min' => ['nullable', 'numeric', 'gte:0'],
            'stawka_max' => ['nullable', 'numeric', 'gte:0'],
            'q' => ['nullable', 'string', 'max:120'],
            'szukaj' => ['nullable', 'string', 'max:120'],
            'sort_by' => ['nullable', 'in:data_zgloszenia,nowa_stawka,status,id'],
            'sort_dir' => ['nullable', 'in:asc,desc'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $min = $this->input('stawka_min');
                $max = $this->input('stawka_max');

                if ($min !== null && $min !== '' && $max !== null && $max !== '' && is_numeric($min) && is_numeric($max)) {
                    if ((float) $max < (float) $min) {
                        $validator->errors()->add('stawka_max', 'Pole stawka_max nie może być mniejsze niż stawka_min.');
                    }
                }
            },
        ];
    }
}
