<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::view('/api/documentation', 'swagger');

Route::get('/api/openapi/{spec}.yaml', function (string $spec) {
    $path = public_path("openapi/{$spec}.yaml");
    abort_unless(file_exists($path), 404);

    return response(file_get_contents($path), 200, [
        'Content-Type' => 'application/yaml; charset=utf-8',
    ]);
})->where('spec', '[a-z0-9_-]+');
