<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UploadOgloszenieObrazekRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'obrazek' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ];
    }

    public function messages(): array
    {
        return [
            'obrazek.required' => 'Wybierz plik graficzny do przesłania.',
            'obrazek.image' => 'Przesłany plik musi być poprawnym obrazem.',
            'obrazek.mimes' => 'Dozwolone formaty obrazków to: JPG, JPEG, PNG lub WEBP.',
            'obrazek.max' => 'Maksymalny rozmiar obrazka to 2 MB.',
        ];
    }
}
