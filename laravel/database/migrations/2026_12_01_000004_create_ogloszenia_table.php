<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ogloszenia', function (Blueprint $table) {
            $table->id();
            $table->foreignId('uzytkownik_id')->constrained('uzytkownicy')->cascadeOnDelete();
            $table->foreignId('osiedle_id')->constrained('osiedla')->cascadeOnDelete();
            $table->foreignId('spoldzielnia_id')->nullable()->constrained('spoldzielnie')->nullOnDelete();
            $table->string('tytul');
            $table->text('opis')->nullable();
            $table->decimal('cena', 12, 2);
            $table->decimal('sugerowana_cena_ai', 12, 2)->nullable();
            $table->decimal('metraz', 8, 2);
            $table->unsignedSmallInteger('liczba_pokoi');
            $table->decimal('czynsz', 8, 2)->nullable();
            $table->smallInteger('pietro')->nullable();
            $table->smallInteger('rok_budowy')->nullable();
            $table->decimal('lat', 10, 7);
            $table->decimal('lon', 10, 7);
            $table->integer('klastr_id')->nullable();
            $table->string('obrazek')->nullable();
            $table->boolean('aktywne')->default(true);
            $table->timestamps();

            $table->index(['osiedle_id', 'aktywne']);
            $table->index('klastr_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ogloszenia');
    }
};
