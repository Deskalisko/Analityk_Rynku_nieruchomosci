<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('zgloszenia_czynszu', function (Blueprint $table) {
            $table->id();
            $table->foreignId('uzytkownik_id')->constrained('uzytkownicy')->cascadeOnDelete();
            $table->foreignId('spoldzielnia_id')->constrained('spoldzielnie')->cascadeOnDelete();
            $table->foreignId('osiedle_id')->nullable()->constrained('osiedla')->nullOnDelete();
            $table->decimal('nowa_stawka', 8, 2);
            $table->string('status', 30)->default('oczekujace');
            $table->text('komentarz')->nullable();
            $table->timestamp('data_zgloszenia')->useCurrent();
            $table->timestamps();

            $table->index(['spoldzielnia_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('zgloszenia_czynszu');
    }
};
