<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OgloszenieResource;
use App\Models\Ogloszenie;
use App\Models\Ulubione;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class UlubioneController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $perPage = (int) ($validated['per_page'] ?? 12);

        $paginator = $request->user()
            ->ulubioneOgloszenia()
            ->where('ogloszenia.aktywne', true)
            ->with([
                'uzytkownik:id,name',
                'osiedle:id,nazwa,srednia_cena_m2',
                'spoldzielnia:id,nazwa,skrot,aktualny_czynsz_m2',
            ])
            ->orderByDesc('ulubione.created_at')
            ->orderByDesc('ogloszenia.id')
            ->paginate($perPage);

        return OgloszenieResource::collection($paginator);
    }

    public function store(Request $request, Ogloszenie $ogloszenie): JsonResponse
    {
        $user = $request->user();

        if (! $ogloszenie->aktywne && ! $user->isAdmin() && $user->id !== $ogloszenie->uzytkownik_id) {
            abort(404);
        }

        $istniejace = Ulubione::query()
            ->where('uzytkownik_id', $user->id)
            ->where('ogloszenie_id', $ogloszenie->id)
            ->first();

        $utworzono = false;
        if (! $istniejace) {
            $istniejace = Ulubione::create([
                'uzytkownik_id' => $user->id,
                'ogloszenie_id' => $ogloszenie->id,
            ]);
            $utworzono = true;
        }

        $ogloszenie->load([
            'uzytkownik:id,name',
            'osiedle:id,nazwa,srednia_cena_m2',
            'spoldzielnia:id,nazwa,skrot,aktualny_czynsz_m2',
        ]);

        return response()->json([
            'message' => $utworzono
                ? 'Ogłoszenie zostało dodane do ulubionych.'
                : 'Ogłoszenie znajduje się już na liście ulubionych.',
            'ulubione_id' => $istniejace->id,
            'ogloszenie_id' => $ogloszenie->id,
            'data' => new OgloszenieResource($ogloszenie),
        ], $utworzono ? 201 : 200);
    }

    public function destroy(Request $request, Ogloszenie $ogloszenie): Response
    {
        $ulubione = Ulubione::query()
            ->where('uzytkownik_id', $request->user()->id)
            ->where('ogloszenie_id', $ogloszenie->id)
            ->firstOrFail();

        Gate::authorize('delete', $ulubione);

        $ulubione->delete();

        return response()->noContent();
    }
}
