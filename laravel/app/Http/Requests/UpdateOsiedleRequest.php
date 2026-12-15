<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateOsiedleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $osiedle = $this->route('osiedle');

        return [
            'nazwa' => [
                'sometimes',
                'required',
                'string',
                'max:150',
                Rule::unique('osiedla', 'nazwa')->ignore($osiedle?->id),
            ],
            'geojson' => ['sometimes', 'required', 'array'],
            'geojson.type' => ['required_with:geojson', 'string', Rule::in(['Polygon', 'MultiPolygon'])],
            'geojson.coordinates' => ['required_with:geojson', 'array', 'min:1'],
            'srednia_cena_m2' => ['sometimes', 'nullable', 'numeric', 'gt:0', 'max:100000'],
            'centrum_lat' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'centrum_lon' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
            'spoldzielnie_ids' => ['sometimes', 'nullable', 'array'],
            'spoldzielnie_ids.*' => ['integer', 'exists:spoldzielnie,id'],
        ];
    }
}
