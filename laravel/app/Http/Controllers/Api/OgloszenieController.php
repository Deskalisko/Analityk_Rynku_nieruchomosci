<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\OgloszenieIndexRequest;
use App\Http\Requests\StoreOgloszenieRequest;
use App\Http\Requests\UpdateOgloszenieRequest;
use App\Http\Requests\UploadOgloszenieObrazekRequest;
use App\Http\Resources\OgloszenieResource;
use App\Models\Ogloszenie;
use App\Models\Osiedle;
use App\Services\AiWycenaService;
use App\Services\WykrywanieZmianyCzynszuService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;

class OgloszenieController extends Controller
{
    public function __construct(
        private readonly WykrywanieZmianyCzynszuService $wykrywanieCzynszu,
        private readonly AiWycenaService $aiWycena
    ) {}

    public function index(OgloszenieIndexRequest $request): AnonymousResourceCollection
    {
        $validated = $request->validated();

        $query = Ogloszenie::query()
            ->with([
                'uzytkownik:id,name',
                'osiedle:id,nazwa,srednia_cena_m2',
                'spoldzielnia:id,nazwa,skrot,aktualny_czynsz_m2',
            ]);

        $authUser = $request->user('sanctum');

        if ($authUser?->isAdmin() && $request->boolean('wszystkie')) {
            // Admin z flaga ?wszystkie=1 widzi zarowno aktywne, jak i nieaktywne oferty.
        } elseif (
            array_key_exists('aktywne', $validated)
            && $validated['aktywne'] !== null
            && (
                $authUser?->isAdmin()
                || (isset($validated['uzytkownik_id']) && $authUser && (int) $validated['uzytkownik_id'] === $authUser->id)
            )
        ) {
            $query->where('aktywne', (bool) $validated['aktywne']);
        } else {
            $query->where('aktywne', true);
        }

        if (isset($validated['cena_min'])) {
            $query->where('cena', '>=', (float) $validated['cena_min']);
        }

        if (isset($validated['cena_max'])) {
            $query->where('cena', '<=', (float) $validated['cena_max']);
        }

        if (isset($validated['metraz_min'])) {
            $query->where('metraz', '>=', (float) $validated['metraz_min']);
        }

        if (isset($validated['metraz_max'])) {
            $query->where('metraz', '<=', (float) $validated['metraz_max']);
        }

        if (isset($validated['liczba_pokoi'])) {
            $query->where('liczba_pokoi', (int) $validated['liczba_pokoi']);
        }

        if (isset($validated['liczba_pokoi_min'])) {
            $query->where('liczba_pokoi', '>=', (int) $validated['liczba_pokoi_min']);
        }

        if (isset($validated['liczba_pokoi_max'])) {
            $query->where('liczba_pokoi', '<=', (int) $validated['liczba_pokoi_max']);
        }

        if (! empty($validated['osiedle_id'])) {
            $query->where('osiedle_id', (int) $validated['osiedle_id']);
        }

        if (! empty($validated['spoldzielnia_id'])) {
            $query->where('spoldzielnia_id', (int) $validated['spoldzielnia_id']);
        }

        if (! empty($validated['uzytkownik_id'])) {
            $query->where('uzytkownik_id', (int) $validated['uzytkownik_id']);
        }

        if (array_key_exists('klastr_id', $validated) && $validated['klastr_id'] !== null && $validated['klastr_id'] !== '') {
            $query->where('klastr_id', (int) $validated['klastr_id']);
        }

        $search = trim((string) ($validated['q'] ?? $validated['szukaj'] ?? ''));
        if ($search !== '') {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_strtolower($search, 'UTF-8'));
            $needle = '%' . $escaped . '%';
            $query->where(function ($subQuery) use ($needle): void {
                $subQuery
                    ->whereRaw("LOWER(COALESCE(tytul, '')) LIKE ? ESCAPE '\\'", [$needle])
                    ->orWhereRaw("LOWER(COALESCE(opis, '')) LIKE ? ESCAPE '\\'", [$needle])
                    ->orWhereHas('osiedle', function ($osiedleQuery) use ($needle): void {
                        $osiedleQuery->whereRaw("LOWER(nazwa) LIKE ? ESCAPE '\\'", [$needle]);
                    });
            });
        }

        $sortBy = $validated['sort_by'] ?? 'created_at';
        $sortDir = $validated['sort_dir'] ?? 'desc';
        $perPage = (int) ($validated['per_page'] ?? 12);

        $paginator = $query
            ->orderBy($sortBy, $sortDir)
            ->orderByDesc('id')
            ->paginate($perPage);

        return OgloszenieResource::collection($paginator);
    }

    public function show(Request $request, Ogloszenie $ogloszenie): OgloszenieResource
    {
        $authUser = $request->user('sanctum');
        if (! $ogloszenie->aktywne && ! $authUser?->isAdmin() && $authUser?->id !== $ogloszenie->uzytkownik_id) {
            abort(404);
        }

        $ogloszenie->load([
            'uzytkownik:id,name',
            'osiedle:id,nazwa,srednia_cena_m2,centrum_lat,centrum_lon',
            'spoldzielnia:id,nazwa,skrot,aktualny_czynsz_m2',
        ]);

        $ogloszenie->setAttribute(
            'fcm_analiza',
            $this->aiWycena->przypiszKlasterBezpiecznie(
                metraz: (float) $ogloszenie->metraz,
                cena: (float) $ogloszenie->cena,
                liczbaPokoi: (int) $ogloszenie->liczba_pokoi,
                czynsz: $ogloszenie->czynsz !== null ? (float) $ogloszenie->czynsz : null,
            )
        );

        return new OgloszenieResource($ogloszenie);
    }

    public function store(StoreOgloszenieRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $osiedle = Osiedle::findOrFail($validated['osiedle_id']);

        $dane = [
            ...$validated,
            'uzytkownik_id' => $request->user()->id,
            'lat' => $validated['lat'] ?? $osiedle->centrum_lat ?? 50.0413,
            'lon' => $validated['lon'] ?? $osiedle->centrum_lon ?? 21.9990,
            'aktywne' => $validated['aktywne'] ?? true,
        ];

        if ($request->hasFile('obrazek')) {
            $dane['obrazek'] = $this->zapiszObrazek($request->file('obrazek'));
        }

        $czynsz = array_key_exists('czynsz', $validated) && $validated['czynsz'] !== null
            ? (float) $validated['czynsz']
            : null;

        $wycenaAi = $this->aiWycena->wycenBezpiecznie(
            metraz: (float) $validated['metraz'],
            liczbaPokoi: (int) $validated['liczba_pokoi'],
            osiedleNazwa: $osiedle->nazwa,
            czynsz: $czynsz,
        );
        if ($wycenaAi !== null && isset($wycenaAi['sugerowana_cena'])) {
            $dane['sugerowana_cena_ai'] = (float) $wycenaAi['sugerowana_cena'];
        }

        $klasterAi = $this->aiWycena->przypiszKlasterBezpiecznie(
            metraz: (float) $validated['metraz'],
            cena: (float) $validated['cena'],
            liczbaPokoi: (int) $validated['liczba_pokoi'],
            czynsz: $czynsz,
        );
        if ($klasterAi !== null && array_key_exists('klastr_id', $klasterAi) && $klasterAi['klastr_id'] !== null) {
            $dane['klastr_id'] = (int) $klasterAi['klastr_id'];
        }

        $ogloszenie = Ogloszenie::create($dane);
        $przeliczWycene = $ogloszenie->sugerowana_cena_ai === null
            || count(array_intersect(array_keys($dane), ['osiedle_id', 'metraz', 'liczba_pokoi', 'czynsz'])) > 0;
        $przeliczKlaster = $ogloszenie->klastr_id === null
            || count(array_intersect(array_keys($dane), ['cena', 'metraz', 'liczba_pokoi', 'czynsz'])) > 0;

        $czynszPo = $ogloszenie->czynsz !== null ? (float) $ogloszenie->czynsz : null;

        if ($przeliczWycene) {
            $osiedleNazwa = $ogloszenie->osiedle?->nazwa ?? Osiedle::find($ogloszenie->osiedle_id)?->nazwa;
            if ($osiedleNazwa) {
                $wycenaAi = $this->aiWycena->wycenBezpiecznie(
                    metraz: (float) $ogloszenie->metraz,
                    liczbaPokoi: (int) $ogloszenie->liczba_pokoi,
                    osiedleNazwa: $osiedleNazwa,
                    czynsz: $czynszPo,
                );
                if ($wycenaAi !== null && isset($wycenaAi['sugerowana_cena'])) {
                    $ogloszenie->sugerowana_cena_ai = (float) $wycenaAi['sugerowana_cena'];
                }
            }
        }

        if ($przeliczKlaster) {
            $klasterAi = $this->aiWycena->przypiszKlasterBezpiecznie(
                metraz: (float) $ogloszenie->metraz,
                cena: (float) $ogloszenie->cena,
                liczbaPokoi: (int) $ogloszenie->liczba_pokoi,
                czynsz: $czynszPo,
            );
            if ($klasterAi !== null && array_key_exists('klastr_id', $klasterAi) && $klasterAi['klastr_id'] !== null) {
                $ogloszenie->klastr_id = (int) $klasterAi['klastr_id'];
            }
        }

        if ($ogloszenie->isDirty()) {
            $ogloszenie->save();
        }

        $wykrycie = $this->wykrywanieCzynszu->sprawdzIZglos($ogloszenie, $request->user()->id);

        $ogloszenie->load([
            'uzytkownik:id,name',
            'osiedle:id,nazwa,srednia_cena_m2',
            'spoldzielnia:id,nazwa,skrot,aktualny_czynsz_m2',
        ]);

        return (new OgloszenieResource($ogloszenie))
            ->additional(['zgloszenie_czynszu' => $wykrycie])
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateOgloszenieRequest $request, Ogloszenie $ogloszenie): OgloszenieResource
    {
        Gate::authorize('update', $ogloszenie);

        $validated = $request->validated();
        $staryObrazek = $ogloszenie->obrazek;
        $dane = Arr::except($validated, ['uzytkownik_id', 'usun_obrazek']);

        if ($request->hasFile('obrazek')) {
            $dane['obrazek'] = $this->zapiszObrazek($request->file('obrazek'));
            $ogloszenie->update($dane);
            $this->usunLokalnyObrazek($staryObrazek);
        } elseif ($request->boolean('usun_obrazek') || (array_key_exists('obrazek', $dane) && $dane['obrazek'] === null)) {
            $dane['obrazek'] = null;
            $ogloszenie->update($dane);
            $this->usunLokalnyObrazek($staryObrazek);
        } else {
            $ogloszenie->update($dane);
            if (array_key_exists('obrazek', $dane) && $dane['obrazek'] !== $staryObrazek) {
                $this->usunLokalnyObrazek($staryObrazek);
            }
        }

        $przeliczWycene = $ogloszenie->sugerowana_cena_ai === null
            || count(array_intersect(array_keys($dane), ['osiedle_id', 'metraz', 'liczba_pokoi', 'czynsz'])) > 0;
        $przeliczKlaster = $ogloszenie->klastr_id === null
            || count(array_intersect(array_keys($dane), ['cena', 'metraz', 'liczba_pokoi', 'czynsz'])) > 0;

        $czynszPo = $ogloszenie->czynsz !== null ? (float) $ogloszenie->czynsz : null;

        if ($przeliczWycene) {
            $osiedleNazwa = $ogloszenie->osiedle?->nazwa ?? Osiedle::find($ogloszenie->osiedle_id)?->nazwa;
            if ($osiedleNazwa) {
                $wycenaAi = $this->aiWycena->wycenBezpiecznie(
                    metraz: (float) $ogloszenie->metraz,
                    liczbaPokoi: (int) $ogloszenie->liczba_pokoi,
                    osiedleNazwa: $osiedleNazwa,
                    czynsz: $czynszPo,
                );
                if ($wycenaAi !== null && isset($wycenaAi['sugerowana_cena'])) {
                    $ogloszenie->sugerowana_cena_ai = (float) $wycenaAi['sugerowana_cena'];
                }
            }
        }

        if ($przeliczKlaster) {
            $klasterAi = $this->aiWycena->przypiszKlasterBezpiecznie(
                metraz: (float) $ogloszenie->metraz,
                cena: (float) $ogloszenie->cena,
                liczbaPokoi: (int) $ogloszenie->liczba_pokoi,
                czynsz: $czynszPo,
            );
            if ($klasterAi !== null && array_key_exists('klastr_id', $klasterAi) && $klasterAi['klastr_id'] !== null) {
                $ogloszenie->klastr_id = (int) $klasterAi['klastr_id'];
            }
        }

        if ($ogloszenie->isDirty()) {
            $ogloszenie->save();
        }

        $wykrycie = $this->wykrywanieCzynszu->sprawdzIZglos($ogloszenie, $request->user()->id);

        $ogloszenie->load([
            'uzytkownik:id,name',
            'osiedle:id,nazwa,srednia_cena_m2',
            'spoldzielnia:id,nazwa,skrot,aktualny_czynsz_m2',
        ]);

        return (new OgloszenieResource($ogloszenie))
            ->additional(['zgloszenie_czynszu' => $wykrycie]);
    }

    public function destroy(Ogloszenie $ogloszenie): Response
    {
        Gate::authorize('delete', $ogloszenie);

        $staryObrazek = $ogloszenie->obrazek;
        $ogloszenie->delete();
        $this->usunLokalnyObrazek($staryObrazek);

        return response()->noContent();
    }

    public function uploadObrazek(UploadOgloszenieObrazekRequest $request, Ogloszenie $ogloszenie): JsonResponse
    {
        Gate::authorize('update', $ogloszenie);

        $staryObrazek = $ogloszenie->obrazek;
        $nowaSciezka = $this->zapiszObrazek($request->file('obrazek'));

        $ogloszenie->update(['obrazek' => $nowaSciezka]);
        $this->usunLokalnyObrazek($staryObrazek);

        $ogloszenie->load([
            'uzytkownik:id,name',
            'osiedle:id,nazwa,srednia_cena_m2',
            'spoldzielnia:id,nazwa,skrot,aktualny_czynsz_m2',
        ]);

        return response()->json([
            'message' => 'Obrazek ogłoszenia został zapisany.',
            'obrazek' => $ogloszenie->obrazek,
            'obrazek_url' => Storage::disk('public')->url($ogloszenie->obrazek),
            'data' => new OgloszenieResource($ogloszenie),
        ]);
    }

    public function deleteObrazek(Ogloszenie $ogloszenie): JsonResponse
    {
        Gate::authorize('update', $ogloszenie);

        $staryObrazek = $ogloszenie->obrazek;
        $ogloszenie->update(['obrazek' => null]);
        $this->usunLokalnyObrazek($staryObrazek);

        $ogloszenie->load([
            'uzytkownik:id,name',
            'osiedle:id,nazwa,srednia_cena_m2',
            'spoldzielnia:id,nazwa,skrot,aktualny_czynsz_m2',
        ]);

        return response()->json([
            'message' => 'Obrazek ogłoszenia został usunięty.',
            'data' => new OgloszenieResource($ogloszenie),
        ]);
    }

    private function zapiszObrazek(UploadedFile $plik): string
    {
        return $plik->store('ogloszenia', 'public');
    }

    private function usunLokalnyObrazek(?string $sciezka): void
    {
        if ($sciezka === null || $sciezka === '') {
            return;
        }

        if (str_starts_with($sciezka, 'http://') || str_starts_with($sciezka, 'https://')) {
            return;
        }

        Storage::disk('public')->delete($sciezka);
    }
}
