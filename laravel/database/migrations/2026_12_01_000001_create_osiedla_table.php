<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('osiedla', function (Blueprint $table) {
            $table->id();
            $table->string('nazwa')->unique();
            $table->jsonb('geojson');
            $table->decimal('srednia_cena_m2', 10, 2)->nullable();
            $table->decimal('centrum_lat', 10, 7)->nullable();
            $table->decimal('centrum_lon', 10, 7)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('osiedla');
    }
};
