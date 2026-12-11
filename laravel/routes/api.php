<?php

use App\Http\Controllers\Api\AnalizaAiController;
use App\Http\Controllers\Api\SpoldzielniaController;
use App\Http\Controllers\Api\ZgloszenieCzynszuController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::apiResource('spoldzielnie', SpoldzielniaController::class)
    ->parameters(['spoldzielnie' => 'spoldzielnia']);
Route::get('/spoldzielnie/{spoldzielnia}/zgloszenia', [SpoldzielniaController::class, 'zgloszenia']);

Route::get('/zgloszenia-czynszu', [ZgloszenieCzynszuController::class, 'index']);
Route::get('/zgloszenia-czynszu/{zgloszenieCzynszu}', [ZgloszenieCzynszuController::class, 'show']);
Route::post('/zgloszenia-czynszu/{zgloszenieCzynszu}/zatwierdz', [ZgloszenieCzynszuController::class, 'zatwierdz']);
Route::post('/zgloszenia-czynszu/{zgloszenieCzynszu}/odrzuc', [ZgloszenieCzynszuController::class, 'odrzuc']);

Route::post('/admin/analiza/przelicz', [AnalizaAiController::class, 'przelicz']);
Route::get('/admin/analiza/statystyki', [AnalizaAiController::class, 'statystyki']);
