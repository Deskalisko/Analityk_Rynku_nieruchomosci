<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSpoldzielniaRequest;
use App\Http\Requests\UpdateSpoldzielniaRequest;
use App\Http\Resources\SpoldzielniaResource;
use App\Http\Resources\ZgloszenieCzynszuResource;
use App\Models\Spoldzielnia;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Arr;

class SpoldzielniaController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        $spoldzielnie = Spoldzielnia::query()
            ->with('osiedla:id,nazwa')
            ->withCount(['ogloszenia', 'zgloszeniaCzynszu'])
            ->orderBy('nazwa')
            ->get();

        return SpoldzielniaResource::collection($spoldzielnie);
    }

    public function show(Spoldzielnia $spoldzielnia): SpoldzielniaResource
    {
        $spoldzielnia
            ->load('osiedla:id,nazwa')
            ->loadCount(['ogloszenia', 'zgloszeniaCzynszu']);

        return new SpoldzielniaResource($spoldzielnia);
    }

    public function store(StoreSpoldzielniaRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $spoldzielnia = Spoldzielnia::create(Arr::except($validated, ['osiedla_ids']));

        if (array_key_exists('osiedla_ids', $validated)) {
            $spoldzielnia->osiedla()->sync($validated['osiedla_ids'] ?? []);
        }

        $spoldzielnia
            ->load('osiedla:id,nazwa')
            ->loadCount(['ogloszenia', 'zgloszeniaCzynszu']);

        return (new SpoldzielniaResource($spoldzielnia))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateSpoldzielniaRequest $request, Spoldzielnia $spoldzielnia): SpoldzielniaResource
    {
        $validated = $request->validated();

        $spoldzielnia->update(Arr::except($validated, ['osiedla_ids']));

        if (array_key_exists('osiedla_ids', $validated)) {
            $spoldzielnia->osiedla()->sync($validated['osiedla_ids'] ?? []);
        }

        $spoldzielnia
            ->load('osiedla:id,nazwa')
            ->loadCount(['ogloszenia', 'zgloszeniaCzynszu']);

        return new SpoldzielniaResource($spoldzielnia);
    }

    public function destroy(Spoldzielnia $spoldzielnia): Response
    {
        $spoldzielnia->delete();

        return response()->noContent();
    }

    public function zgloszenia(Spoldzielnia $spoldzielnia): AnonymousResourceCollection
    {
        $zgloszenia = $spoldzielnia->zgloszeniaCzynszu()
            ->with([
                'uzytkownik:id,name,email',
                'osiedle:id,nazwa',
                'spoldzielnia:id,nazwa,skrot,aktualny_czynsz_m2',
            ])
            ->orderByDesc('data_zgloszenia')
            ->orderByDesc('id')
            ->get();

        return ZgloszenieCzynszuResource::collection($zgloszenia);
    }
}
