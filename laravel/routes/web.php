<?php

use App\Models\User;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::get('/api/documentation', function () {
    $devToken = null;

    if (app()->isLocal()) {
        try {
            $admin = User::where('email', 'admin@analityk.pl')->first();
            if ($admin) {
                $admin->tokens()->where('name', 'swagger-ui-dev')->delete();
                $devToken = $admin->createToken('swagger-ui-dev')->plainTextToken;
            }
        } catch (\Throwable) {
            $devToken = null;
        }
    }

    return view('swagger', ['devToken' => $devToken]);
});

Route::get('/api/openapi/{spec}.yaml', function (string $spec) {
    $path = public_path("openapi/{$spec}.yaml");
    abort_unless(file_exists($path), 404);

    return response(file_get_contents($path), 200, [
        'Content-Type' => 'application/yaml; charset=utf-8',
    ]);
})->where('spec', '[a-z0-9_-]+');
