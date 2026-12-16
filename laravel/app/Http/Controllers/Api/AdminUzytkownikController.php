<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreUzytkownikRequest;
use App\Http\Requests\UpdateUzytkownikBlockRequest;
use App\Http\Requests\UpdateUzytkownikRequest;
use App\Http\Requests\UpdateUzytkownikRoleRequest;
use App\Http\Requests\UzytkownikIndexRequest;
use App\Http\Resources\UzytkownikResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class AdminUzytkownikController extends Controller
{
    public function index(UzytkownikIndexRequest $request): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', User::class);

        $validated = $request->validated();

        $query = User::query()
            ->withCount(['ogloszenia', 'ulubione', 'zgloszeniaCzynszu']);

        if (! empty($validated['rola'])) {
            $query->where('rola', $validated['rola']);
        }

        if (array_key_exists('zablokowany', $validated) && $validated['zablokowany'] !== null) {
            $query->where('zablokowany', (bool) $validated['zablokowany']);
        }

        $search = trim((string) ($validated['q'] ?? $validated['szukaj'] ?? ''));
        if ($search !== '') {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_strtolower($search, 'UTF-8'));
            $needle = '%' . $escaped . '%';
            $query->where(function ($subQuery) use ($needle): void {
                $subQuery
                    ->whereRaw("LOWER(name) LIKE ? ESCAPE '\\'", [$needle])
                    ->orWhereRaw("LOWER(email) LIKE ? ESCAPE '\\'", [$needle]);
            });
        }

        $sortBy = $validated['sort_by'] ?? 'id';
        $sortDir = $validated['sort_dir'] ?? 'asc';
        $perPage = (int) ($validated['per_page'] ?? 15);

        $paginator = $query
            ->orderBy($sortBy, $sortDir)
            ->orderBy('id')
            ->paginate($perPage);

        return UzytkownikResource::collection($paginator);
    }

    public function show(User $uzytkownik): UzytkownikResource
    {
        Gate::authorize('view', $uzytkownik);

        $uzytkownik->loadCount(['ogloszenia', 'ulubione', 'zgloszeniaCzynszu']);

        return new UzytkownikResource($uzytkownik);
    }

    public function store(StoreUzytkownikRequest $request): JsonResponse
    {
        Gate::authorize('create', User::class);

        $validated = $request->validated();

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => $validated['password'],
            'rola' => $validated['rola'],
            'totp_enabled' => false,
            'zablokowany' => (bool) ($validated['zablokowany'] ?? false),
        ]);

        $user->loadCount(['ogloszenia', 'ulubione', 'zgloszeniaCzynszu']);

        return (new UzytkownikResource($user))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateUzytkownikRequest $request, User $uzytkownik): UzytkownikResource|JsonResponse
    {
        Gate::authorize('update', $uzytkownik);

        $validated = $request->validated();

        if ($request->user()->id === $uzytkownik->id) {
            if (array_key_exists('rola', $validated) && $validated['rola'] !== $uzytkownik->rola) {
                return response()->json([
                    'message' => 'Nie możesz zmienić własnej roli administratora.',
                ], 422);
            }

            if (array_key_exists('zablokowany', $validated) && (bool) $validated['zablokowany']) {
                return response()->json([
                    'message' => 'Nie możesz zablokować własnego konta administratora.',
                ], 422);
            }
        }

        if (array_key_exists('password', $validated) && ($validated['password'] === null || $validated['password'] === '')) {
            unset($validated['password']);
        }

        $uzytkownik->update($validated);

        if ($uzytkownik->isBlocked()) {
            $uzytkownik->tokens()->delete();
        }

        $uzytkownik->loadCount(['ogloszenia', 'ulubione', 'zgloszeniaCzynszu']);

        return new UzytkownikResource($uzytkownik);
    }

    public function zmienRole(UpdateUzytkownikRoleRequest $request, User $uzytkownik): JsonResponse
    {
        if ($request->user()->id === $uzytkownik->id) {
            return response()->json([
                'message' => 'Nie możesz zmienić własnej roli administratora.',
            ], 422);
        }

        Gate::authorize('changeRole', $uzytkownik);

        $uzytkownik->update([
            'rola' => $request->validated('rola'),
        ]);

        $uzytkownik->loadCount(['ogloszenia', 'ulubione', 'zgloszeniaCzynszu']);

        return response()->json([
            'message' => 'Rola użytkownika została zaktualizowana.',
            'data' => new UzytkownikResource($uzytkownik),
        ]);
    }

    public function zmienBlokade(UpdateUzytkownikBlockRequest $request, User $uzytkownik): JsonResponse
    {
        if ($request->user()->id === $uzytkownik->id) {
            return response()->json([
                'message' => 'Nie możesz zablokować własnego konta administratora.',
            ], 422);
        }

        Gate::authorize('toggleBlock', $uzytkownik);

        $zablokowany = (bool) $request->validated('zablokowany');
        $uzytkownik->update([
            'zablokowany' => $zablokowany,
        ]);

        if ($zablokowany) {
            $uzytkownik->tokens()->delete();
        }

        $uzytkownik->loadCount(['ogloszenia', 'ulubione', 'zgloszeniaCzynszu']);

        return response()->json([
            'message' => $zablokowany ? 'Użytkownik został zablokowany.' : 'Użytkownik został odblokowany.',
            'data' => new UzytkownikResource($uzytkownik),
        ]);
    }

    public function destroy(Request $request, User $uzytkownik): Response|JsonResponse
    {
        if ($request->user()->id === $uzytkownik->id) {
            return response()->json([
                'message' => 'Nie możesz usunąć własnego konta administratora.',
            ], 422);
        }

        Gate::authorize('delete', $uzytkownik);

        $uzytkownik->tokens()->delete();
        $uzytkownik->delete();

        return response()->noContent();
    }
}
