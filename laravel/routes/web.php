<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::view('/api/documentation', 'swagger');

Route::get('/api/openapi.yaml', function () {
    $path = public_path('openapi.yaml');
    abort_unless(file_exists($path), 404);

    return response(file_get_contents($path), 200, [
        'Content-Type' => 'application/yaml; charset=utf-8',
    ]);
});
