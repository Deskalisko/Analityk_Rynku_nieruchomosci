<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ulubione', function (Blueprint $table) {
            $table->id();
            $table->foreignId('uzytkownik_id')->constrained('uzytkownicy')->cascadeOnDelete();
            $table->foreignId('ogloszenie_id')->constrained('ogloszenia')->cascadeOnDelete();
            $table->unique(['uzytkownik_id', 'ogloszenie_id']);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ulubione');
    }
};
