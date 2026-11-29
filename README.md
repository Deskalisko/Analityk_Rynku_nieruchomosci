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
- **Docker Desktop** (wersja `4.99`) — [instrukcja instalacji na Windows](https://docs.docker.com/desktop/setup/install/windows-install/)

---

## 2. Uruchomienie i obsługa (Docker)

Uruchomienie całego projektu (`analityk_laravel`, `analityk_python`, `analityk_postgres`):

```powershell
docker compose up -d --build
```

Zatrzymanie kontenerów:

```powershell
docker compose down
```

Podgląd logów:

```powershell
docker logs analityk_laravel
docker logs analityk_python
docker logs analityk_postgres
```

Migracje Laravela w kontenerze:

```powershell
docker exec -it analityk_laravel php artisan migrate
```

Jednorazowa instalacja Laravela 13 (już wykonana w repozytorium):

```powershell
docker compose run --rm --no-deps laravel bash -c "composer create-project laravel/laravel:^13.0 temp_app && shopt -s dotglob && mv temp_app/* . && rm -rf temp_app"
```

---

## 3. Baza danych PostgreSQL (Docker)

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

## 4. Opcjonalne narzędzia lokalne na Windowsa

Jeśli chcesz przeglądać bazę graficznie z Windowsa (łącząc się do Dockera na `localhost:5433`):

- **pgAdmin 4** (instalacja z PowerShella bez klikania):
  ```powershell
  winget install -e --id PostgreSQL.pgAdmin
  ```
- **Lokalny PostgreSQL 19.0** (opcjonalnie, używany na innych projektach — port `5432`, więc nie koliduje z Dockerem na `5433`; [pobranie EDB](https://www.enterprisedb.com/downloads/postgres-postgresql-downloads))

---

## 5. Dokumentacja (LaTeX)

Formatka dokumentacji technicznej w LaTeX znajduje się w folderze `Dokumentacja/` (kompilowana lokalnie).

---

## 6. Harmonogram i GitHub Project

- **Tablica zadań i Roadmapa:** [GitHub Project #2](https://github.com/users/Deskalisko/projects/2) (widoki `Roadmap`, `Board`, `Backlog`; 7 etapów `M0–M6`, 3-poziomowy podział `Epik -> Moduł -> Zadanie`).
