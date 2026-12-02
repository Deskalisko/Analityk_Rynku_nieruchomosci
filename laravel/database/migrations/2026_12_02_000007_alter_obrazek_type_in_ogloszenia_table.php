<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ogloszenia', function (Blueprint $table) {
            $table->text('obrazek')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('ogloszenia', function (Blueprint $table) {
            $table->string('obrazek')->nullable()->change();
        });
    }
};
