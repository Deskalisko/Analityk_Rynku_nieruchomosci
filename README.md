# Analityk Rynku Nieruchomości

**Autorzy:**
- Dominik Kuraś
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

## 2. Uruchomienie projektu (Docker)

Uruchomienie wszystkich kontenerów w tle (`laravel`, `python`, `postgres`):
```powershell
docker compose up -d --build
```

Zatrzymanie i usunięcie kontenerów:
```powershell
docker compose down
```

Podgląd logów wybranego kontenera:
```powershell
docker logs analityk_laravel
docker logs analityk_python
docker logs analityk_postgres
```

Jednorazowa instalacja Laravela 13 (już wykonana w repozytorium):
```powershell
docker compose run --rm --no-deps laravel bash -c "composer create-project laravel/laravel:^13.0 temp_app && shopt -s dotglob && mv temp_app/* . && rm -rf temp_app"
```

---

## 3. Baza danych PostgreSQL

**Lokalna wersja na środowisku dev:** `PostgreSQL 19.0` + `pgAdmin 4 (9.19)` + `PostGIS 3.7.0` + `psqlODBC`

Masz dwie opcje pracy z bazą:

### Opcja A: Tylko Docker (bez instalacji lokalnej)
Kontener `analityk_postgres` startuje automatycznie po `docker compose up -d --build`:
- **Host:** `localhost`
- **Port:** `5433` (na zewnątrz, żeby nie kolidował z lokalnym PostgreSQL na `5432`)
- **Baza:** `analityk_nieruchomosci`
- **User / Hasło:** `postgres` / `123`

### Opcja B: Instalacja lokalna z terminala (bez klikania)

1. **Instalacja PostgreSQL (PowerShell / winget):**
   ```powershell
   winget install -e --id PostgreSQL.PostgreSQL.18
   ```
   *(Opcjonalnie: jeśli pobierzesz nowszy instalator `.exe` z [EnterpriseDB](https://www.enterprisedb.com/downloads/postgres-postgresql-downloads), możesz go zainstalować cicho z terminala:)*
   ```powershell
   .\postgresql-19.0-2-windows-x64.exe --mode unattended --superpassword 123 --serverport 5432
   ```

2. **Instalacja pgAdmin 4 (opcjonalnie):**
   ```powershell
   winget install -e --id PostgreSQL.pgAdmin
   ```

3. **Dodanie `psql` i `pg_dump` do `PATH` (PowerShell, dla wersji 19):**
   ```powershell
   [Environment]::SetEnvironmentVariable("Path", [Environment]::GetEnvironmentVariable("Path", "User") + ";C:\Program Files\PostgreSQL\19\bin", "User")
   ```
   *(Po zmianie otwórz nowy terminal, żeby odświeżyć `PATH`.)*

4. **Sprawdzenie wersji i usługi Windows:**
   ```powershell
   psql --version
   Get-Service *postgres*
   ```

---

## 4. Połączenie, Python i Backup

### Połączenie z bazą przez terminal (`psql`)
- **Lokalny PostgreSQL (port `5432`):**
  ```powershell
  psql -U postgres -h localhost -p 5432
  ```
- **PostgreSQL w Dockerze (port `5433`):**
  ```powershell
  psql -U postgres -h localhost -p 5433 -d analityk_nieruchomosci
  ```

### Sterownik PostgreSQL dla Pythona (lokalny `.venv`)
```powershell
pip install "psycopg[binary]"
```

### Backup bazy danych
Skrypt tworzy czysty plik `.sql` bez komentarzy systemowych:
```powershell
.\backup_bazy.bat
```
