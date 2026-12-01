<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('osiedla_spoldzielnie', function (Blueprint $table) {
            $table->id();
            $table->foreignId('osiedle_id')->constrained('osiedla')->cascadeOnDelete();
            $table->foreignId('spoldzielnia_id')->constrained('spoldzielnie')->cascadeOnDelete();
            $table->unique(['osiedle_id', 'spoldzielnia_id']);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('osiedla_spoldzielnie');
    }
};
