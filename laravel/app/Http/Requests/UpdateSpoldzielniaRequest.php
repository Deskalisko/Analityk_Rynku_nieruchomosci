<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSpoldzielniaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $spoldzielnia = $this->route('spoldzielnia');

        return [
            'nazwa' => [
                'sometimes',
                'required',
                'string',
                'max:150',
                Rule::unique('spoldzielnie', 'nazwa')->ignore($spoldzielnia?->id),
            ],
            'skrot' => ['sometimes', 'nullable', 'string', 'max:50'],
            'aktualny_czynsz_m2' => ['sometimes', 'required', 'numeric', 'gt:0', 'max:200'],
            'strona_www' => ['sometimes', 'nullable', 'url', 'max:255'],
            'osiedla_ids' => ['sometimes', 'nullable', 'array'],
            'osiedla_ids.*' => ['integer', 'exists:osiedla,id'],
        ];
    }
}
