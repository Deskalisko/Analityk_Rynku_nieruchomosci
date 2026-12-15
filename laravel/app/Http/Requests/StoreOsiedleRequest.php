<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreOsiedleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nazwa' => ['required', 'string', 'max:150', 'unique:osiedla,nazwa'],
            'geojson' => ['required', 'array'],
            'geojson.type' => ['required', 'string', Rule::in(['Polygon', 'MultiPolygon'])],
            'geojson.coordinates' => ['required', 'array', 'min:1'],
            'srednia_cena_m2' => ['nullable', 'numeric', 'gt:0', 'max:100000'],
            'centrum_lat' => ['nullable', 'numeric', 'between:-90,90'],
            'centrum_lon' => ['nullable', 'numeric', 'between:-180,180'],
            'spoldzielnie_ids' => ['nullable', 'array'],
            'spoldzielnie_ids.*' => ['integer', 'exists:spoldzielnie,id'],
        ];
    }
}
