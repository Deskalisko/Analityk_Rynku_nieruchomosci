<?php

use App\Http\Controllers\Api\AdminUzytkownikController;
use App\Http\Controllers\Api\AnalizaAiController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\OgloszenieController;
use App\Http\Controllers\Api\OsiedleController;
use App\Http\Controllers\Api\SpoldzielniaController;
use App\Http\Controllers\Api\UlubioneController;
use App\Http\Controllers\Api\WycenaController;
use App\Http\Controllers\Api\ZgloszenieCzynszuController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->middleware('throttle:10,1')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/reset-password', [AuthController::class, 'resetPassword']);
});

Route::apiResource('spoldzielnie', SpoldzielniaController::class)
    ->only(['index', 'show'])
    ->parameters(['spoldzielnie' => 'spoldzielnia']);
Route::get('/spoldzielnie/{spoldzielnia}/zgloszenia', [SpoldzielniaController::class, 'zgloszenia']);

Route::apiResource('osiedla', OsiedleController::class)
    ->only(['index', 'show'])
    ->parameters(['osiedla' => 'osiedle']);
Route::get('/osiedla/{osiedle}/ogloszenia', [OsiedleController::class, 'ogloszenia']);

Route::apiResource('ogloszenia', OgloszenieController::class)
    ->only(['index', 'show'])
    ->parameters(['ogloszenia' => 'ogloszenie']);

Route::post('/wycena', [WycenaController::class, 'wycen']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });
    Route::match(['put', 'patch'], '/user', [AuthController::class, 'updateProfile']);

    Route::post('/auth/logout', [AuthController::class, 'logout']);

    Route::apiResource('ogloszenia', OgloszenieController::class)
        ->except(['index', 'show'])
        ->parameters(['ogloszenia' => 'ogloszenie']);
    Route::post('/ogloszenia/{ogloszenie}/obrazek', [OgloszenieController::class, 'uploadObrazek']);
    Route::delete('/ogloszenia/{ogloszenie}/obrazek', [OgloszenieController::class, 'deleteObrazek']);

    Route::get('/ulubione', [UlubioneController::class, 'index']);
    Route::post('/ulubione/{ogloszenie}', [UlubioneController::class, 'store']);
    Route::delete('/ulubione/{ogloszenie}', [UlubioneController::class, 'destroy']);

    Route::prefix('auth/totp')->middleware('throttle:10,1')->group(function () {
        Route::post('/setup', [AuthController::class, 'setupTotp']);
        Route::post('/enable', [AuthController::class, 'enableTotp']);
        Route::post('/disable', [AuthController::class, 'disableTotp']);
    });

    Route::get('/zgloszenia-czynszu', [ZgloszenieCzynszuController::class, 'index']);
    Route::get('/zgloszenia-czynszu/{zgloszenieCzynszu}', [ZgloszenieCzynszuController::class, 'show']);

    Route::middleware('admin')->group(function () {
        Route::post('/admin/analiza/przelicz', [AnalizaAiController::class, 'przelicz']);
        Route::get('/admin/analiza/statystyki', [AnalizaAiController::class, 'statystyki']);

        Route::apiResource('/admin/uzytkownicy', AdminUzytkownikController::class)
            ->parameters(['uzytkownicy' => 'uzytkownik']);
        Route::match(['put', 'patch'], '/admin/uzytkownicy/{uzytkownik}/rola', [AdminUzytkownikController::class, 'zmienRole']);
        Route::match(['put', 'patch'], '/admin/uzytkownicy/{uzytkownik}/blokada', [AdminUzytkownikController::class, 'zmienBlokade']);

        Route::apiResource('spoldzielnie', SpoldzielniaController::class)
            ->except(['index', 'show'])
            ->parameters(['spoldzielnie' => 'spoldzielnia']);

        Route::apiResource('osiedla', OsiedleController::class)
            ->except(['index', 'show'])
            ->parameters(['osiedla' => 'osiedle']);

        Route::post('/zgloszenia-czynszu/{zgloszenieCzynszu}/zatwierdz', [ZgloszenieCzynszuController::class, 'zatwierdz']);
        Route::post('/zgloszenia-czynszu/{zgloszenieCzynszu}/odrzuc', [ZgloszenieCzynszuController::class, 'odrzuc']);
    });
});