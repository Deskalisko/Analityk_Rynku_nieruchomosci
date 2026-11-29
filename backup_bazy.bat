@echo off
chcp 65001 > nul
echo Tworzenie backupu bazy danych (bez komentarzy systemowych)...

set PGPASSWORD=123

set DB_NAME=analityk_nieruchomosci
::baza nie jest jeszcze utworzona
set DB_USER=postgres

::ścieżka docelowa
set BACKUP_FILE="%~dp0backup_analityk_nieruchomosci.sql"

::pg_dump.exe
set PG_DUMP="C:\Program Files\PostgreSQL\19\bin\pg_dump.exe"
if not exist %PG_DUMP% set PG_DUMP="C:\Program Files\PostgreSQL\18\bin\pg_dump.exe"
if not exist %PG_DUMP% set PG_DUMP="E:\Program Files\PostgreSQL\18\bin\pg_dump.exe"
if not exist %PG_DUMP% set PG_DUMP="C:\Program Files\PostgreSQL\17\bin\pg_dump.exe"
if not exist %PG_DUMP% set PG_DUMP="C:\Program Files\PostgreSQL\16\bin\pg_dump.exe"

:: ZMIANA TUTAJ:
:: Usunąłem "-f %BACKUP_FILE%" i dodałem przekierowanie przez potok "| findstr"
:: /V - wypisz linie, które NIE pasują
:: /B - szukaj wzorca na początku linii
:: /C:"--" - szukaj ciągu znaków "--"
%PG_DUMP% -U %DB_USER% -d %DB_NAME% --clean --if-exists --no-comments | findstr /V /B /C:"--" > %BACKUP_FILE%

if %ERRORLEVEL% equ 0 (
    echo.
    echo SUKCES! Czysty backup zapisany w:
    echo %BACKUP_FILE%
    timeout /t 1 > nul
) else (
    echo.
    echo BLAD! Sprawdz sciezke do PostgreSQL lub haslo.
    pause
)