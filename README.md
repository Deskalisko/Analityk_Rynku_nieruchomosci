# Analityk Rynku Nieruchomości

**Autorzy:**

- Dominik Kuraś (lider)
- Nikolas Kida
- Kamil Kopczyk

**Przedmioty:** AI2, ISI, PI

---

## 1. Wymagania wstępne (Windows)

- **WSL** (wersja `3.0.5`) — instalacja z PowerShella:
  ```powershell
  wsl --install
  ```
- **Docker Desktop** (wersja `4.99`) – [instrukcja instalacji na Windows](https://docs.docker.com/desktop/setup/install/windows-install/)

---

## 2. Pierwsze uruchomienie na nowym komputerze (po `git clone`)

Uruchom Docker Desktop wykonaj kolejno w katalogu projektu:

1. **Utwórz plik `.env` dla Laravela** (nie jest trzymany w repozytorium):

   ```powershell
   copy laravel\.env.example laravel\.env
   ```

   Upewnij się, że w `laravel\.env` masz ustawioną bazę PostgreSQL z Dockera:

   ```env
   DB_CONNECTION=pgsql
   DB_HOST=postgres
   DB_PORT=5432
   DB_DATABASE=analityk_nieruchomosci
   DB_USERNAME=postgres
   DB_PASSWORD=123
   ```

2. **Zbuduj i uruchom wszystkie kontenery:**

   ```powershell
   docker compose up -d --build
   ```

3. **Zainstaluj zależności Laravela (`vendor/`), wygeneruj klucz i uruchom migracje + seedy:**

   ```powershell
   docker exec -it analityk_laravel composer install
   docker exec -it analityk_laravel php artisan key:generate
   docker exec -it analityk_laravel php artisan migrate --seed
   ```

4. **Adresy lokalne po uruchomieniu:**
   - **Frontend (React SPA):** `http://localhost:5173`
   - **Backend API (Laravel):** `http://localhost:8000`
   - **Serwis AI (Python Flask):** `http://localhost:5000`
   - **PostgreSQL (z Windowsa / pgAdmin 4):** `localhost:5433` (baza `analityk_nieruchomosci`, user `postgres`, hasło `123`)

---

## 3. Uruchomienie i obsługa (Docker)

Uruchomienie całego projektu z przebudową obrazów (po zmianach w `Dockerfile`, `requirements.txt`, `package.json`):

```powershell
docker compose up -d --build
```

uruchomienie (bez przebudowy):

```powershell
docker compose up -d
```

Zatrzymanie kontenerów (z zachowaniem danych w bazie `pgdata`):

```powershell
docker compose down
```

wstrzymanie / wznowienie kontenerów:

```powershell
docker compose stop
docker compose start
```

Podgląd logów:

```powershell
docker logs analityk_frontend
docker logs analityk_laravel
docker logs analityk_python
docker logs analityk_postgres
```

Migracje i seedy Laravela wykonują się automatycznie przy starcie kontenera `analityk_laravel` (jeśli istnieje `vendor/` i `.env`). Ręczne wywołanie / reset bazy:

```powershell
docker exec -it analityk_laravel php artisan migrate
docker exec -it analityk_laravel php artisan migrate:fresh --seed
```

> **Uwaga:** wszystkie polecenia `docker exec ...` działają wyłącznie wtedy, gdy kontenery są uruchomione (`docker compose up -d` lub `docker compose start`). Po wykonaniu `docker compose down` kontenery są usuwane i próba użycia `docker exec` zwróci błąd np. `No such container: analityk_laravel`.

Jednorazowa instalacja Laravela 13 (już wykonana w repozytorium):

```powershell
docker compose run --rm --no-deps laravel bash -c "composer create-project laravel/laravel:^13.0 temp_app && shopt -s dotglob && mv temp_app/* . && rm -rf temp_app"
```

### Gdzie co działa (usługi i porty startowe)

- **Frontend React SPA (`analityk_frontend`):** `http://localhost:5173` — aplikacja kliencka (Vite + React).
- **Backend Laravel (`analityk_laravel`):** `http://localhost:8000` — główne API REST (status zdrowia: `http://localhost:8000/up`).
- **Mikroserwis AI (`analityk_python`):** `http://localhost:5000` — serwis Python Flask (status JSON: `http://localhost:5000/` oraz `http://localhost:5000/health`).
- **Baza PostgreSQL (`analityk_postgres`):** wewnątrz Dockera `postgres:5432`, z Windowsa `localhost:5433` (baza `analityk_nieruchomosci`).

### Jak sprawdzić i przetestować obecny stan prac

1. **Sprawdź, czy wszystkie 4 kontenery działają:**
   ```powershell
   docker ps
   ```
2. **Sprawdź strony i endpointy statusu w przeglądarce:**
   - React: `http://localhost:5173`
   - Laravel: `http://localhost:8000/up`
   - Flask AI: `http://localhost:5000/health` (zwraca `{"status":"healthy"}`)
3. **Uruchom testy automatyczne Laravela** (sprawdzaj migracje, relacje modeli, seedery, zdjęcia Wikimedia i obecność ofert):
   ```powershell
   docker exec -it analityk_laravel php artisan test
   ```
4. **Przetestuj generator danych Rzeszowa w Pythonie** (generuje 150 ofert — 140 standardowych + 10 anomalii — w granicach 12 osiedli, w tym 24 bez spółdzielni, z realistycznymi opisami i 150 unikalnymi linkami Wikimedia, i aktualizuje dane seedera Laravela):
   ```powershell
   docker exec -it analityk_python python generator_ofert.py
   ```
   Opcjonalnie możesz odświeżyć linki Wikimedia bezpośrednio z API w Laravelu (`cURL` + `Api-User-Agent`, pomija lokalne uploady użytkowników):
   ```powershell
   docker exec -it analityk_laravel php artisan db:seed --class=UpdateUniqueImagesSeeder
   ```
5. **Podejrzyj wyseedowane tabele w PostgreSQL**:
   ```powershell
   docker exec -it analityk_postgres psql -U postgres -d analityk_nieruchomosci -c "SELECT (SELECT COUNT(*) FROM osiedla) AS osiedla, (SELECT COUNT(*) FROM spoldzielnie) AS spoldzielnie, (SELECT COUNT(*) FROM uzytkownicy) AS uzytkownicy, (SELECT COUNT(*) FROM ogloszenia) AS ogloszenia, (SELECT COUNT(*) FROM ulubione) AS ulubione, (SELECT COUNT(*) FROM zgloszenia_czynszu) AS zgloszenia;"
   ```
6. **Przetestuj moduł przygotowania danych AI (`#21` — podgląd z PostgreSQL przed podpięciem pod API Flaska):**
   - Wpisz w PowerShellu, aby sprawdzić wczytanie `150` ofert z bazy, czyszczenie braków, podział `80/20` (`120/30`), `15` cech po One-Hot Encoding oraz macierz `(150, 4)` pod klastrowanie:
   ```powershell
   docker exec analityk_python python preprocessing.py
   ```
7. **Przetestuj mikroserwis AI we Flasku (`#20`, `#23`, `#24`):**
   - **Jak działa model (2 etapy):** `POST /api/ai/train-regression` uczy regresję na aktualnych ofertach z PostgreSQL i zapisuje gotowy model do pliku `python/models/regresja_linear.joblib` (odpala się rzadko, np. po zmianie danych). Z kolei `POST /api/ai/predict-price` nie trenuje już niczego od zera — tylko wczytuje gotowy plik `.joblib` i wylicza cenę.
   - **Przeglądarka:** wejdź na `http://localhost:5000/` (lista aktywnych endpointów AI).
   - **PowerShell — status i połączenie z PostgreSQL** (powinno zwrócić `status: healthy` i `database: connected`):
   ```powershell
   Invoke-RestMethod http://localhost:5000/health?check_db=1
   ```
   - **PowerShell — trening modelu regresji na aktualnych ofertach z PostgreSQL** (powinno zwrócić `zrodlo_danych: postgresql`, `odfiltrowane_anomalie_train: 8`, `train_size: 112`, `mae` ok. `38 044` PLN i dodatnią wagę `num__metraz`):
   ```powershell
   Invoke-RestMethod -Uri http://localhost:5000/api/ai/train-regression -Method Post -ContentType "application/json" -Body "{}"
   ```
   - **PowerShell — wycena pojedynczego mieszkania (`200 OK`):**
     - Zamiast PowerShella możesz też użyć **Postmana / Thunder Clienta w VS Code** (wysyłając zwykły JSON na `POST http://localhost:5000/api/ai/predict-price`). W samym JSON-ie zmieniasz następujące pola:
       - `metraz` — liczba `> 0` (wymagane, np. `35`, `55.5`, `80`),
       - `liczba_pokoi` — liczba całkowita `> 0` (wymagane, np. `1`, `2`, `3`, `4`),
       - `czynsz` — liczba `>= 0` (opcjonalne, np. `450`, `600`; jeśli pominiesz to pole, model sam wstawi medianę),
       - `osiedle` (nazwa) **albo** `osiedle_id` (`1`–`12` z tabeli `osiedla`): `1: Śródmieście`, `2: Baranówka`, `3: Nowe Miasto`, `4: Drabinianka`, `5: Słocina`, `6: Zalesie`, `7: Pobitno`, `8: Projektant (Przybyszówka)`, `9: Staromieście`, `10: Kmity`, `11: 1000-lecia`, `12: Staroniwa`.
     - Podgląd aktualnych osiedli i ich średnich cen z bazy PostgreSQL (możesz też zobaczyć w pgAdmin 4):
   ```powershell
   docker exec -it analityk_postgres psql -U postgres -d analityk_nieruchomosci -c "SELECT id, nazwa, srednia_cena_m2 FROM osiedla ORDER BY id;"
   ```
     - Przykład 1 — pełna oferta (`Baranówka`, `55 m2`, `3 pokoje`, `czynsz 500` — powinno wycenić na ok. `463 tys. PLN`):
   ```powershell
   Invoke-RestMethod -Uri http://localhost:5000/api/ai/predict-price -Method Post -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes('{"metraz":55,"liczba_pokoi":3,"czynsz":500,"osiedle":"Baranówka"}'))
   ```
     - Przykład 2 — kalkulator gościa bez czynszu (`Śródmieście`, `50 m2`, `2 pokoje` — imputer uzupełnia medianę czynszu, wynik ok. `572 tys. PLN`; zamiast `"osiedle":"Śródmieście"` można podać `"osiedle_id":1`):
   ```powershell
   Invoke-RestMethod -Uri http://localhost:5000/api/ai/predict-price -Method Post -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes('{"metraz":50,"liczba_pokoi":2,"osiedle":"Śródmieście"}'))
   ```
   - **PowerShell — test walidacji błędnych danych (`HTTP 422`):** powinno zwrócić odpowiedź JSON z listą błędów w `details` dla ujemnego metrażu, ułamkowej liczby pokoi i braku osiedla:
   ```powershell
   curl.exe -i -X POST http://localhost:5000/api/ai/predict-price -H "Content-Type: application/json" -d '{\"metraz\":-10,\"liczba_pokoi\":2.5}'
   ```
   - **PowerShell — pełny pakiet testów automatycznych Pythona** (`19` testów: preprocessing, regresja i obsługa kodów `200/400/404/405/413/422/503`):
   ```powershell
   docker exec analityk_python python -m unittest discover -s tests -v
   ```

### Konta startowe w bazie (`UzytkownicySeeder`)

Seeder tworzy w tabeli `uzytkownicy` `9` gotowych kont testowych (z powiązanymi ofertami, ulubionymi i zgłoszeniami czynszu) pod przyszłe logowanie i testy ról w API/React (etapy 3–4):

- **`admin@analityk.pl`** / hasło: `Admin123!` (`Administrator`, rola `admin`) — konto administratora i analityka (moderacja ogłoszeń, zatwierdzanie stawek czynszu, panel modeli AI).
- **`user@analityk.pl`** / hasło: `User123!` (`Jan Kowalski`, rola `user`) — główne konto zwykłego użytkownika (ma przypisane ogłoszenia, `4` ulubione oferty oraz `2` zgłoszenia czynszu).
- **`anna@analityk.pl`**, **`piotr@analityk.pl`**, **`katarzyna@analityk.pl`**, **`tomasz@analityk.pl`**, **`magda@analityk.pl`**, **`michal@analityk.pl`**, **`karolina@analityk.pl`** / hasło: `User123!` (rola `user`) — `7` dodatkowych kont użytkowników z równomiernie rozdzielonymi ofertami i ulubionymi.

---

## 4. Baza danych PostgreSQL (Docker)

Baza startuje automatycznie w kontenerze `analityk_postgres`:

- **Host wewnątrz Dockera (Laravel / Python):** `postgres`, port `5432`
- **Host z Windowsa (np. pgAdmin 4):** `localhost`, port `5433`
- **Baza:** `analityk_nieruchomosci`
- **User / Hasło:** `postgres` / `123`

Wejście do bazy z terminala (przez kontener — bez lokalnego `psql`):

```powershell
docker exec -it analityk_postgres psql -U postgres -d analityk_nieruchomosci
```

Backup bazy z kontenera Docker (zapisuje czysty plik `.sql` w folderze projektu):

```powershell
.\backup_bazy.bat
```

---

## 5. Opcjonalne narzędzia lokalne na Windowsa

Jeśli chcesz przeglądać bazę graficznie z Windowsa (łącząc się do Dockera na `localhost:5433`):

- **pgAdmin 4** (instalacja z PowerShella bez klikania):
  ```powershell
  winget install -e --id PostgreSQL.pgAdmin
  ```
- **Lokalny PostgreSQL 19.0** (opcjonalnie, używany na innych projektach — port `5432`, więc nie koliduje z Dockerem na `5433`; [pobranie EDB](https://www.enterprisedb.com/downloads/postgres-postgresql-downloads))

---

## 6. Dokumentacja (LaTeX)

Formatka dokumentacji technicznej w LaTeX znajduje się w folderze `Dokumentacja/` (kompilowana lokalnie).

---

## 7. Harmonogram i GitHub Project

- **Tablica zadań i Roadmapa:** [GitHub Project #2](https://github.com/users/Deskalisko/projects/2) (widoki `Roadmap`, `Board`, `Backlog`; 7 etapów `M0–M6`, 3-poziomowy podział `Epik -> Moduł -> Zadanie`).
