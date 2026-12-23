# Frontend — Analityk Rynku Nieruchomości (React + Vite)

Aplikacja SPA w React 19 + Vite działająca w kontenerze `analityk_frontend` (`http://localhost:5173`).

## Zasady i system wizualny

Przed zmianami w UI przeczytaj [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md):
- kolory wyłącznie przez zmienne z `src/styles/tokens.css` (motyw `light` / `dark`),
- liczby z klasą `.mono` (`JetBrains Mono`),
- tłumaczenia `PL / EN` w `src/i18n/translations.js`,
- w plikach `.jsx` eksportujemy tylko komponenty React (`oxlint` `react/only-export-components`).

## Uruchomienie i weryfikacja (Docker)

```powershell
docker exec analityk_frontend npm run lint
docker exec analityk_frontend npm run build
```

Po zmianach w `package.json`:

```powershell
docker compose up -d --build --renew-anon-volumes frontend
```
