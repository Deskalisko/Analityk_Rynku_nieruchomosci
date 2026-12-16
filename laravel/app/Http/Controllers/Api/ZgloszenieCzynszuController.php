<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ZgloszenieCzynszuIndexRequest;
use App\Http\Requests\ZgloszenieDecyzjaRequest;
use App\Http\Resources\ZgloszenieCzynszuResource;
use App\Models\ZgloszenieCzynszu;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class ZgloszenieCzynszuController extends Controller
{
    public function index(ZgloszenieCzynszuIndexRequest $request): AnonymousResourceCollection
    {
        $validated = $request->validated();

        $authUser = $request->user();

        $query = ZgloszenieCzynszu::query()
            ->with([
                'uzytkownik:id,name,email',
                'spoldzielnia:id,nazwa,skrot,aktualny_czynsz_m2',
                'osiedle:id,nazwa',
            ]);

        if (! $authUser->isAdmin()) {
            $query->where('uzytkownik_id', $authUser->id);
        }

        if (! empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        if (! empty($validated['spoldzielnia_id'])) {
            $query->where('spoldzielnia_id', (int) $validated['spoldzielnia_id']);
        }

        if (! empty($validated['osiedle_id'])) {
            $query->where('osiedle_id', (int) $validated['osiedle_id']);
        }

        if (! empty($validated['data_od'])) {
            $query->whereDate('data_zgloszenia', '>=', $validated['data_od']);
        }

        if (! empty($validated['data_do'])) {
            $query->whereDate('data_zgloszenia', '<=', $validated['data_do']);
        }

        if (isset($validated['stawka_min'])) {
            $query->where('nowa_stawka', '>=', (float) $validated['stawka_min']);
        }

        if (isset($validated['stawka_max'])) {
            $query->where('nowa_stawka', '<=', (float) $validated['stawka_max']);
        }

        $search = trim((string) ($validated['q'] ?? $validated['szukaj'] ?? ''));
        if ($search !== '') {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_strtolower($search, 'UTF-8'));
            $needle = '%' . $escaped . '%';
            $query->where(function ($subQuery) use ($needle): void {
                $subQuery
                    ->whereRaw("LOWER(COALESCE(komentarz, '')) LIKE ? ESCAPE '\\'", [$needle])
                    ->orWhereHas('spoldzielnia', function ($spQuery) use ($needle): void {
                        $spQuery
                            ->whereRaw("LOWER(nazwa) LIKE ? ESCAPE '\\'", [$needle])
                            ->orWhereRaw("LOWER(COALESCE(skrot, '')) LIKE ? ESCAPE '\\'", [$needle]);
                    })
                    ->orWhereHas('uzytkownik', function ($userQuery) use ($needle): void {
                        $userQuery->whereRaw("LOWER(name) LIKE ? ESCAPE '\\'", [$needle]);
                    });
            });
        }

        $sortBy = $validated['sort_by'] ?? 'data_zgloszenia';
        $sortDir = $validated['sort_dir'] ?? 'desc';
        $perPage = (int) ($validated['per_page'] ?? 10);

        $paginator = $query
            ->orderBy($sortBy, $sortDir)
            ->orderByDesc('id')
            ->paginate($perPage);

        return ZgloszenieCzynszuResource::collection($paginator);
    }

    public function show(Request $request, ZgloszenieCzynszu $zgloszenieCzynszu): ZgloszenieCzynszuResource
    {
        $authUser = $request->user();
        if (! $authUser->isAdmin() && $zgloszenieCzynszu->uzytkownik_id !== $authUser->id) {
            abort(403, 'Brak dostępu do zgłoszenia innego użytkownika.');
        }

        $zgloszenieCzynszu->load([
            'uzytkownik:id,name,email',
            'spoldzielnia:id,nazwa,skrot,aktualny_czynsz_m2',
            'osiedle:id,nazwa',
        ]);

        return new ZgloszenieCzynszuResource($zgloszenieCzynszu);
    }

    public function zatwierdz(ZgloszenieDecyzjaRequest $request, ZgloszenieCzynszu $zgloszenieCzynszu): JsonResponse
    {
        if ($zgloszenieCzynszu->status !== 'oczekujace') {
            return response()->json([
                'message' => 'Zgłoszenie zostało już rozpatrzone.',
            ], 422);
        }

        $validated = $request->validated();
        $poprzedniaStawka = 0.0;

        DB::transaction(function () use ($zgloszenieCzynszu, $validated, &$poprzedniaStawka): void {
            $spoldzielnia = $zgloszenieCzynszu->spoldzielnia()->lockForUpdate()->firstOrFail();
            $poprzedniaStawka = (float) $spoldzielnia->aktualny_czynsz_m2;

            $spoldzielnia->aktualny_czynsz_m2 = $zgloszenieCzynszu->nowa_stawka;
            $spoldzielnia->save();

            $zgloszenieCzynszu->status = 'zatwierdzone';
            if (array_key_exists('komentarz', $validated) && $validated['komentarz'] !== null && $validated['komentarz'] !== '') {
                $zgloszenieCzynszu->komentarz = $validated['komentarz'];
            }
            $zgloszenieCzynszu->save();
        });

        $zgloszenieCzynszu->load([
            'uzytkownik:id,name,email',
            'spoldzielnia:id,nazwa,skrot,aktualny_czynsz_m2',
            'osiedle:id,nazwa',
        ]);

        return response()->json([
            'message' => 'Zgłoszenie zostało zatwierdzone, a stawka spółdzielni zaktualizowana.',
            'poprzednia_stawka' => $poprzedniaStawka,
            'nowa_stawka' => (float) $zgloszenieCzynszu->nowa_stawka,
            'data' => new ZgloszenieCzynszuResource($zgloszenieCzynszu),
        ]);
    }

    public function odrzuc(ZgloszenieDecyzjaRequest $request, ZgloszenieCzynszu $zgloszenieCzynszu): JsonResponse
    {
        if ($zgloszenieCzynszu->status !== 'oczekujace') {
            return response()->json([
                'message' => 'Zgłoszenie zostało już rozpatrzone.',
            ], 422);
        }

        $validated = $request->validated();

        $zgloszenieCzynszu->status = 'odrzucone';
        if (array_key_exists('komentarz', $validated) && $validated['komentarz'] !== null && $validated['komentarz'] !== '') {
            $zgloszenieCzynszu->komentarz = $validated['komentarz'];
        }
        $zgloszenieCzynszu->save();

        $zgloszenieCzynszu->load([
            'uzytkownik:id,name,email',
            'spoldzielnia:id,nazwa,skrot,aktualny_czynsz_m2',
            'osiedle:id,nazwa',
        ]);

        return response()->json([
            'message' => 'Zgłoszenie zostało odrzucone.',
            'data' => new ZgloszenieCzynszuResource($zgloszenieCzynszu),
        ]);
    }
}
