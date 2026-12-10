<?php

use App\Http\Controllers\Api\SpoldzielniaController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::apiResource('spoldzielnie', SpoldzielniaController::class)
    ->parameters(['spoldzielnie' => 'spoldzielnia']);
Route::get('/spoldzielnie/{spoldzielnia}/zgloszenia', [SpoldzielniaController::class, 'zgloszenia']);
