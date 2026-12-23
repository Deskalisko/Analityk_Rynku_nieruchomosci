<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('uzytkownicy', function (Blueprint $table) {
            $table->string('telefon', 30)->nullable()->after('email');
        });

        Schema::table('ogloszenia', function (Blueprint $table) {
            $table->string('telefon_kontaktowy', 30)->nullable()->after('opis');
        });
    }

    public function down(): void
    {
        Schema::table('ogloszenia', function (Blueprint $table) {
            $table->dropColumn('telefon_kontaktowy');
        });

        Schema::table('uzytkownicy', function (Blueprint $table) {
            $table->dropColumn('telefon');
        });
    }
};
