<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class WycenaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'metraz' => ['required', 'numeric', 'gt:0', 'max:10000'],
            'liczba_pokoi' => ['required', 'integer', 'min:1', 'max:20'],
            'czynsz' => ['nullable', 'numeric', 'gte:0', 'max:100000'],
            'osiedle_id' => ['required_without:osiedle', 'nullable', 'integer', 'exists:osiedla,id'],
            'osiedle' => ['required_without:osiedle_id', 'nullable', 'string', 'max:150', 'exists:osiedla,nazwa'],
            'model' => ['nullable', 'string', 'in:LinearRegression,DecisionTreeRegressor,RandomForestRegressor'],
        ];
    }
}
