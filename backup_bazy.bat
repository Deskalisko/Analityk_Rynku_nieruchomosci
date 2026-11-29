@echo off
chcp 65001 > nul
echo Tworzenie backupu bazy danych z kontenera Docker (bez komentarzy systemowych)...

set CONTAINER_NAME=analityk_postgres
set PGPASSWORD=123
set DB_NAME=analityk_nieruchomosci
set DB_USER=postgres

::docelowa ścieżka
set BACKUP_FILE="%~dp0backup_analityk_nieruchomosci.sql"

:: Sprawdzenie czy kontener działa
docker ps --format "{{.Names}}" | findstr /X /C:"%CONTAINER_NAME%" > nul
if %ERRORLEVEL% neq 0 (
    echo BLAD! Kontener %CONTAINER_NAME% nie jest uruchomiony.
    echo Uruchom go poleceniem: docker compose up -d
    pause
    exit /b 1
)

::baza bezposrednio z kontenera Docker (bez lokalnego pg_dump)
docker exec -e PGPASSWORD=%PGPASSWORD% %CONTAINER_NAME% pg_dump -U %DB_USER% -d %DB_NAME% --clean --if-exists --no-comments | findstr /V /B /C:"--" > %BACKUP_FILE%

if %ERRORLEVEL% equ 0 (
    echo.
    echo SUKCES! Czysty backup zapisany w:
    echo %BACKUP_FILE%
    timeout /t 1 > nul
) else (
    echo.
    echo BLAD! Nie udalo sie wykonac backupu bazy %DB_NAME% z kontenera %CONTAINER_NAME%.
    pause
)
