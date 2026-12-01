<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('spoldzielnie', function (Blueprint $table) {
            $table->id();
            $table->string('nazwa')->unique();
            $table->string('skrot', 60)->nullable();
            $table->decimal('aktualny_czynsz_m2', 8, 2);
            $table->string('strona_www')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('spoldzielnie');
    }
};
