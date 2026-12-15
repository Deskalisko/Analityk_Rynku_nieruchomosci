<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UzytkownikIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('zablokowany') && is_string($this->input('zablokowany'))) {
            $val = strtolower($this->input('zablokowany'));
            if ($val === 'true') {
                $this->merge(['zablokowany' => true]);
            } elseif ($val === 'false') {
                $this->merge(['zablokowany' => false]);
            }
        }
    }

    public function rules(): array
    {
        return [
            'rola' => ['nullable', 'in:admin,user'],
            'zablokowany' => ['nullable', 'boolean'],
            'q' => ['nullable', 'string', 'max:120'],
            'szukaj' => ['nullable', 'string', 'max:120'],
            'sort_by' => ['nullable', 'in:id,name,email,rola,zablokowany,created_at'],
            'sort_dir' => ['nullable', 'in:asc,desc'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
