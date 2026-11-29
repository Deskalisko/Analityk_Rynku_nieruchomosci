# Analityk-Rynku-nieruchomosci

Dominik Kuraś
Nikolas Kida
Kamil Kopczyk

AI2
ISI
PI

wersja 3.0.5
instalacja wsl z PS
wsl --install

wersja 4.99
Pobranie dockera z https://docs.docker.com/desktop/setup/install/windows-install/

uruchomienie
docker compose up -d

zamykanie / wylaczenie
docker compose down

logi
docker logs analityk_python / analityk_laravel / analityk_postgres

instalacja laravela

docker compose run --rm --no-deps laravel bash -c "composer create-project laravel/laravel:^13.0 temp_app && shopt -s dotglob && mv temp_app/\* . && rm -rf temp_app"

https://docs.google.com/document/d/19AZpvcdtBv7ELGtfq2SaPgVTTTaK9_Q0N2uLdVVdQ4A/

Pobranie postgressa
https://www.enterprisedb.com/downloads/postgres-postgresql-downloads
wersja lokalna: PostgreSQL 19.0 + pgAdmin 4 (9.19) + PostGIS 3.7.0 + psqlODBC

instalacja postgressa z terminala (PowerShell / winget):
winget install -e --id PostgreSQL.PostgreSQL.18
lub
.\postgresql-19.0-2-windows-x64.exe --mode unattended --superpassword 123 --serverport 5432

instalacja pgAdmin 4:
winget install -e --id PostgreSQL.pgAdmin

albo bez instalacji lokalnej - sam kontener w dockerze (port 5433, baza analityk_nieruchomosci, user postgres, haslo 123):
docker compose up -d --build

dodanie psql i pg_dump do PATH z PS:
[Environment]::SetEnvironmentVariable("Path", [Environment]::GetEnvironmentVariable("Path", "User") + ";C:\Program Files\PostgreSQL\19\bin", "User")

sprawdzenie wersji i uslugi z PS:
psql --version
Get-Service _postgres_

polaczenie z baza z terminala:
lokalny postgres (port 5432):
psql -U postgres -h localhost -p 5432
docker postgres (port 5433):
psql -U postgres -h localhost -p 5433 -d analityk_nieruchomosci

sterownik postgresa do pythona (lokalny venv):
pip install "psycopg[binary]"

backup bazy:
.\backup_bazy.bat
