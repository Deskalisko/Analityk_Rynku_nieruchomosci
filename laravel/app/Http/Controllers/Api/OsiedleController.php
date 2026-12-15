<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreOsiedleRequest;
use App\Http\Requests\UpdateOsiedleRequest;
use App\Http\Resources\OgloszenieResource;
use App\Http\Resources\OsiedleResource;
use App\Models\Osiedle;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Arr;

class OsiedleController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        $osiedla = Osiedle::query()
            ->with('spoldzielnie:id,nazwa,skrot,aktualny_czynsz_m2')
            ->withCount(['ogloszenia', 'spoldzielnie'])
            ->orderBy('nazwa')
            ->get();

        return OsiedleResource::collection($osiedla);
    }

    public function show(Osiedle $osiedle): OsiedleResource
    {
        $osiedle
            ->load('spoldzielnie:id,nazwa,skrot,aktualny_czynsz_m2')
            ->loadCount(['ogloszenia', 'spoldzielnie']);

        return new OsiedleResource($osiedle);
    }

    public function store(StoreOsiedleRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $osiedle = Osiedle::create(Arr::except($validated, ['spoldzielnie_ids']));

        if (array_key_exists('spoldzielnie_ids', $validated)) {
            $osiedle->spoldzielnie()->sync($validated['spoldzielnie_ids'] ?? []);
        }

        $osiedle
            ->load('spoldzielnie:id,nazwa,skrot,aktualny_czynsz_m2')
            ->loadCount(['ogloszenia', 'spoldzielnie']);

        return (new OsiedleResource($osiedle))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateOsiedleRequest $request, Osiedle $osiedle): OsiedleResource
    {
        $validated = $request->validated();

        $osiedle->update(Arr::except($validated, ['spoldzielnie_ids']));

        if (array_key_exists('spoldzielnie_ids', $validated)) {
            $osiedle->spoldzielnie()->sync($validated['spoldzielnie_ids'] ?? []);
        }

        $osiedle
            ->load('spoldzielnie:id,nazwa,skrot,aktualny_czynsz_m2')
            ->loadCount(['ogloszenia', 'spoldzielnie']);

        return new OsiedleResource($osiedle);
    }

    public function destroy(Osiedle $osiedle): Response
    {
        $osiedle->delete();

        return response()->noContent();
    }

    public function ogloszenia(Request $request, Osiedle $osiedle): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $perPage = (int) ($validated['per_page'] ?? 15);

        $paginator = $osiedle->ogloszenia()
            ->where('aktywne', true)
            ->with([
                'uzytkownik:id,name',
                'osiedle:id,nazwa,srednia_cena_m2',
                'spoldzielnia:id,nazwa,skrot,aktualny_czynsz_m2',
            ])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($perPage);

        return OgloszenieResource::collection($paginator);
    }
}
