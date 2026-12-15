<?php

namespace App\Services;

use App\Models\Ogloszenie;
use App\Models\Spoldzielnia;
use App\Models\ZgloszenieCzynszu;

class WykrywanieZmianyCzynszuService
{
    public const PROG_ROZNICY_PLN_M2 = 0.05;

    /**
     * Porownuje wyliczona stawke czynszu/m2 z oferta wzgledem bazowej stawki spoldzielni
     * i w razie roznicy >= 0.05 PLN/m2 zapisuje oczekujace zgloszenie dla administratora.
     */
    public function sprawdzIZglos(Ogloszenie $ogloszenie, int $uzytkownikId): array
    {
        if (
            ! $ogloszenie->spoldzielnia_id
            || $ogloszenie->czynsz === null
            || (float) $ogloszenie->czynsz <= 0
            || (float) $ogloszenie->metraz <= 0
        ) {
            return [
                'wykryto_zmiane' => false,
                'utworzono_zgloszenie' => false,
                'powod' => 'brak_spoldzielni_lub_czynszu',
            ];
        }

        $spoldzielnia = Spoldzielnia::find($ogloszenie->spoldzielnia_id);
        if (! $spoldzielnia) {
            return [
                'wykryto_zmiane' => false,
                'utworzono_zgloszenie' => false,
                'powod' => 'brak_spoldzielni',
            ];
        }

        $wyliczona = round((float) $ogloszenie->czynsz / (float) $ogloszenie->metraz, 2);
        $aktualna = round((float) $spoldzielnia->aktualny_czynsz_m2, 2);
        $roznica = round($wyliczona - $aktualna, 2);
        $skrot = $spoldzielnia->skrot ?: $spoldzielnia->nazwa;

        if (abs($roznica) < self::PROG_ROZNICY_PLN_M2) {
            return [
                'wykryto_zmiane' => false,
                'utworzono_zgloszenie' => false,
                'spoldzielnia_id' => $spoldzielnia->id,
                'spoldzielnia_skrot' => $skrot,
                'aktualna_stawka_m2' => $aktualna,
                'wyliczona_stawka_m2' => $wyliczona,
                'roznica_m2' => $roznica,
                'powod' => 'stawka_zgodna',
            ];
        }

        $istniejace = ZgloszenieCzynszu::query()
            ->where('spoldzielnia_id', $spoldzielnia->id)
            ->where('status', 'oczekujace')
            ->where('nowa_stawka', $wyliczona)
            ->first();

        if ($istniejace) {
            return [
                'wykryto_zmiane' => true,
                'utworzono_zgloszenie' => false,
                'zgloszenie_id' => $istniejace->id,
                'status' => $istniejace->status,
                'spoldzielnia_id' => $spoldzielnia->id,
                'spoldzielnia_skrot' => $skrot,
                'aktualna_stawka_m2' => $aktualna,
                'wyliczona_stawka_m2' => $wyliczona,
                'roznica_m2' => $roznica,
                'komunikat' => sprintf(
                    'Wykryto roznice stawki dla %s (%s vs %s zl/m2) - oczekujace zgloszenie #%d juz istnieje.',
                    $skrot,
                    number_format($wyliczona, 2, '.', ''),
                    number_format($aktualna, 2, '.', ''),
                    $istniejace->id
                ),
            ];
        }

        $zgloszenie = ZgloszenieCzynszu::create([
            'uzytkownik_id' => $uzytkownikId,
            'spoldzielnia_id' => $spoldzielnia->id,
            'osiedle_id' => $ogloszenie->osiedle_id,
            'nowa_stawka' => $wyliczona,
            'status' => 'oczekujace',
            'komentarz' => sprintf(
                'Automatyczne wykrycie z ogloszenia #%d (czynsz %s zl / %s m2 = %s zl/m2, w bazie %s zl/m2).',
                $ogloszenie->id,
                number_format((float) $ogloszenie->czynsz, 2, '.', ''),
                number_format((float) $ogloszenie->metraz, 2, '.', ''),
                number_format($wyliczona, 2, '.', ''),
                number_format($aktualna, 2, '.', '')
            ),
            'data_zgloszenia' => now(),
        ]);

        return [
            'wykryto_zmiane' => true,
            'utworzono_zgloszenie' => true,
            'zgloszenie_id' => $zgloszenie->id,
            'status' => $zgloszenie->status,
            'spoldzielnia_id' => $spoldzielnia->id,
            'spoldzielnia_skrot' => $skrot,
            'aktualna_stawka_m2' => $aktualna,
            'wyliczona_stawka_m2' => $wyliczona,
            'roznica_m2' => $roznica,
            'komunikat' => sprintf(
                'Wykryto nowa stawke czynszu dla %s: %s zl/m2 (obecna: %s zl/m2). Utworzono zgloszenie #%d dla administratora.',
                $skrot,
                number_format($wyliczona, 2, '.', ''),
                number_format($aktualna, 2, '.', ''),
                $zgloszenie->id
            ),
        ];
    }
}
