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

Uruchom Docker Desktop i wykonaj kolejno w katalogu projektu:
1. **Utwórz plik `.env` dla Laravela** (nie jest trzymany w repozytorium — `laravel\.env.example` ma już skonfigurowany PostgreSQL z Dockera):

   ```powershell
   copy laravel\.env.example laravel\.env
   ```

2. **Zbuduj i uruchom wszystkie kontenery** (przy pierwszym starcie kontenery automatycznie instalują `vendor/`, `node_modules/`, paczki Pythona oraz wykonują migracje, seedy i `storage:link` — odczekaj ok. 1–2 min):

   ```powershell
   docker compose up -d --build
   ```

3. **Wygeneruj klucz aplikacji Laravela (`APP_KEY`):**

   ```powershell
   docker exec analityk_laravel php artisan key:generate
   ```

   *(Opcjonalnie po `git pull`, jeśli doszły nowe paczki w `frontend/package.json` i strona nie wstaje):*

   ```powershell
   docker compose up -d --build --renew-anon-volumes frontend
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
4. **Przetestuj generator danych Rzeszowa w Pythonie** (generuje 220 ofert: 206 standardowych w 3 segmentach rynkowych + 14 anomalii w granicach 15 osiedli, z nierównomiernym rozkładem per osiedle, z realistycznymi opisami i sprawdzoną pulą 150 zdjęć Wikimedia przypisaną cyklicznie, i aktualizuje dane seedera Laravela):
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
   - Wpisz w PowerShellu, aby sprawdzić wczytanie `220` ofert z bazy, czyszczenie braków, podział `80/20` (`176/44`), `18` cech po One-Hot Encoding oraz macierz `(220, 5)` pod klastrowanie (z wyliczaną automatycznie `cena_m2`):
   ```powershell
   docker exec analityk_python python preprocessing.py
   ```
7. **Przetestuj mikroserwis AI we Flasku (`#20`, `#23`, `#24`, `#80`, `#81`):**
   - **Jak działa model (2 etapy):** `POST /api/ai/train-regression` (lub `docker exec analityk_python python regresja.py`) uczy jednocześnie **3 modele regresji** (`LinearRegression`, `DecisionTreeRegressor` z doborem `max_depth` przez CV na `train` oraz `RandomForestRegressor`), liczy `MAE` i `RMSE`, automatycznie wybiera zwycięzcę (`best_model`) i zapisuje całość do `python/models/regresja_models.joblib`. Z kolei `POST /api/ai/predict-price` wczytuje gotowy plik `.joblib` i zwraca wycenę ze zwycięzcy + porównanie cen wszystkich 3 modeli (`porownanie_modeli`).
   - **Czym jest plik `python/models/regresja_models.joblib`:**
     - _Skąd się bierze:_ powstaje podczas treningu (`POST /api/ai/train-regression` lub `python regresja.py`) przez zapis `joblib.dump()` z biblioteki `joblib` (standard w `scikit-learn` do zapisywania gotowych modeli). Jeśli pliku jeszcze nie ma na dysku, funkcja `zaladuj_lub_trenuj_model()` sama go wygeneruje przy pierwszym zapytaniu o wycenę.
     - _Co jest w środku:_ wszystkie 3 wytrenowane pipeline'y (`LinearRegression`, `DecisionTreeRegressor`, `RandomForestRegressor`) razem z dopasowanymi `OneHotEncoder` i `SimpleImputer`, wyliczone metryki `MAE`/`RMSE`, nazwa `best_model`, wagi cech i mapa osiedli.
     - _Po co i jak go odczytujemy:_ przy każdej wycenie (`POST /api/ai/predict-price`) Flask nie musi za każdym razem pobierać ofert z PostgreSQL ani liczyć treningu z walidacją krzyżową. Wczytuje gotowy plik przez `joblib.load()` i zwraca wynik w ułamku sekundy. Plik nadpisuje się dopiero po ponownym uruchomieniu treningu, gdy zmienią się oferty w bazie.
   - **Jak wybieramy najlepszy model (`MAE`, `RMSE`) i dlaczego teraz wygrywa `RandomForestRegressor`:**
     - _Podział na zbiór treningowy i testowy:_ `220` ofert dzielimy na `176` treningowych (po odcięciu `13` skrajnych anomalii cenowych metodą IQR zostaje `163` do nauki) oraz `44` testowych. Każdy z 3 algorytmów wylicza potem ceny tych `44` mieszkań ze zbioru testowego i porównujemy je z prawdziwymi cenami.
     - _Jak liczymy błąd (przykład dla 3 mieszkań):_ załóżmy, że model pomylił się kolejno o `10 tys.`, `20 tys.` i `90 tys. PLN` (kwoty za całe mieszkanie, nie za m²). **`MAE`** to zwykła średnia z pomyłek: `(10 + 20 + 90) / 3 = 40 tys. PLN` (tyle myli się przeciętnie na jednym mieszkaniu). **`RMSE`** najpierw podnosi każdą pomyłkę do kwadratu, liczy średnią i wyciąga pierwiastek (daje ok. `54 tys. PLN`), przez co dużo mocniej karze za jedną dużą wpadkę (`90 tys.`) i zawsze jest większe lub równe `MAE`. System wybiera jako `best_model` ten model, który ma najniższe `RMSE` (przy remisie decyduje `MAE`).
     - _Dlaczego teraz wygrywa `RandomForestRegressor` (`MAE ok. 29.2 tys.`, `RMSE ok. 36.9 tys.`), a nie `LinearRegression` (`MAE ok. 33.3 tys.`, `RMSE ok. 42.7 tys.`) czy `DecisionTreeRegressor` (`MAE ok. 39.0 tys.`, `RMSE ok. 50.1 tys.`):_ wprowadziliśmy wyraźne progi cenowe zależne od segmentu (Ekonomiczny / Standardowy / Premium) i zwiększył się udział % metrażu w cenie za m², przez co zależność przestała być czysto liniowa. `LinearRegression` zakłada jedną stałą stawkę za kolejny metr na danym osiedlu, więc gorzej trafia w skoki między segmentami. `RandomForestRegressor` uśrednia `100` drzew decyzyjnych, które naturalnie dzielą metraż i osiedla na przedziały, dzięki czemu najlepiej łapie te progi.
   - **Porównanie wyników po urealnieniu segmentów i dodaniu 15 osiedli (`220` ofert, dane z PostgreSQL):**

     | Model                         | Wcześniej (`165/44` po IQR, przed progami)          | Teraz (`163/44` po IQR, z progami segmentów)       | Zmiana `RMSE` |
     | :---------------------------- | :-------------------------------------------------- | :------------------------------------------------- | :------------ |
     | `RandomForestRegressor` (**BEST**) | `MAE 34 003 PLN` / `RMSE 48 134 PLN` (`depth=10`) | `MAE 29 220 PLN` / `RMSE 36 944 PLN` (`depth=10`)  | `-11 190 PLN` |
     | `LinearRegression`            | `MAE 33 410 PLN` / `RMSE 40 659 PLN`                | `MAE 33 282 PLN` / `RMSE 42 734 PLN`               | `+2 075 PLN`  |
     | `DecisionTreeRegressor`       | `MAE 39 152 PLN` / `RMSE 59 231 PLN` (`depth=6`)    | `MAE 38 955 PLN` / `RMSE 50 126 PLN` (`depth=5`)   | `-9 105 PLN`  |

     Po wprowadzeniu progów cenowych dla segmentów i dodaniu 3 nowych osiedli błędy `RandomForestRegressor` oraz `DecisionTreeRegressor` wyraźnie spadły, a las losowy przejął rolę `best_model`.

   - **Przeglądarka:** wejdź na `http://localhost:5000/` (lista aktywnych endpointów AI).
   - **PowerShell — status i połączenie z PostgreSQL** (powinno zwrócić `status: healthy` i `database: connected`):

   ```powershell
   Invoke-RestMethod http://localhost:5000/health?check_db=1
   ```

   - **PowerShell — trening 3 modeli regresji na aktualnych ofertach z PostgreSQL** (zwraca `best_model`, `mae`, `rmse`, `modele` z porównaniem wszystkich 3 algorytmów oraz wagi cech):

   ```powershell
   Invoke-RestMethod -Uri http://localhost:5000/api/ai/train-regression -Method Post -ContentType "application/json" -Body "{}" | ConvertTo-Json -Depth 5
   ```

   ```powershell
   docker exec analityk_python python regresja.py
   ```

   - **PowerShell — wycena pojedynczego mieszkania (`200 OK`):**
     - Zamiast PowerShella możesz też użyć **Postmana / Thunder Clienta w VS Code** (wysyłając zwykły JSON na `POST http://localhost:5000/api/ai/predict-price`). W samym JSON-ie zmieniasz następujące pola:
       - `metraz` — liczba `> 0` (wymagane, np. `35`, `55.5`, `80`),
       - `liczba_pokoi` — liczba całkowita `> 0` (wymagane, np. `1`, `2`, `3`, `4`),
       - `czynsz` — liczba `>= 0` (opcjonalne, np. `450`, `600`; jeśli pominiesz to pole, model sam wstawi medianę),
       - `osiedle` (nazwa) **albo** `osiedle_id` (`1`–`15` z tabeli `osiedla`): `1: Śródmieście`, `2: Baranówka`, `3: Nowe Miasto`, `4: Drabinianka`, `5: Słocina`, `6: Zalesie`, `7: Pobitno`, `8: Projektant (Przybyszówka)`, `9: Staromieście`, `10: Kmity`, `11: 1000-lecia`, `12: Staroniwa`, `13: Mieszka I`, `14: Paderewskiego`, `15: Dąbrowskiego`.
     - Podgląd aktualnych osiedli i ich średnich cen z bazy PostgreSQL (możesz też zobaczyć w pgAdmin 4):

   ```powershell
   docker exec -it analityk_postgres psql -U postgres -d analityk_nieruchomosci -c "SELECT id, nazwa, srednia_cena_m2 FROM osiedla ORDER BY id;"
   ```

   - opcjonalnie możesz też podać `model` (`LinearRegression`, `DecisionTreeRegressor` lub `RandomForestRegressor`), żeby wymusić wycenę konkretnym algorytmem; bez tego zwraca zwycięzcę + `porownanie_modeli` dla wszystkich 3.
   - Przykład 1 — pełna oferta (`Baranówka`, `55 m2`, `3 pokoje`, `czynsz 500` — powinno wycenić na ok. `531 tys. PLN` oraz zwrócić `porownanie_modeli`):

   ```powershell
   Invoke-RestMethod -Uri http://localhost:5000/api/ai/predict-price -Method Post -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes('{"metraz":55,"liczba_pokoi":3,"czynsz":500,"osiedle":"Baranówka"}')) | ConvertTo-Json -Depth 5
   ```

   - Przykład 2 — kalkulator gościa bez czynszu (`Śródmieście`, `50 m2`, `2 pokoje` — imputer uzupełnia medianę czynszu, wynik ok. `617 tys. PLN`; zamiast `"osiedle":"Śródmieście"` można podać `"osiedle_id":1`):

   ```powershell
   Invoke-RestMethod -Uri http://localhost:5000/api/ai/predict-price -Method Post -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes('{"metraz":50,"liczba_pokoi":2,"osiedle":"Śródmieście"}')) | ConvertTo-Json -Depth 5
   ```

   - **PowerShell — test walidacji błędnych danych (`HTTP 422`):** powinno zwrócić odpowiedź JSON z listą błędów w `details` dla ujemnego metrażu, ułamkowej liczby pokoi i braku osiedla:

   ```powershell
   curl.exe -i -X POST http://localhost:5000/api/ai/predict-price -H "Content-Type: application/json" -d '{\"metraz\":-10,\"liczba_pokoi\":2.5}'
   ```

   - **PowerShell — pełny pakiet testów automatycznych Pythona** (`41` testów: preprocessing, regresja, K-Means, Fuzzy C-Means, DBSCAN, `assign-cluster`, `retrain-and-evaluate` i obsługa kodów `200/400/404/405/413/422/503`):

   ```powershell
   docker exec analityk_python python -m unittest discover -s tests -v
   ```

8. **Przetestuj klasteryzację rozmytą Fuzzy C-Means (`#27` — segmentacja ofert i oferty graniczne):**
   - **Po co to robimy i do czego przyda się w aplikacji:**
     - Przy dodawaniu lub edycji ogłoszenia backend automatycznie przypisze lokal do jednego z 3 segmentów cenowych (`klastr_id`: `0 = Ekonomiczny`, `1 = Standardowy`, `2 = Premium`) — ułatwi to filtrowanie na liście ofert i kolorowanie pinezek na mapie Leaflet.
     - Zwykły `K-Means` wrzuca mieszkanie sztywno do jednej szufladki. **Fuzzy C-Means (FCM)** wylicza dodatkowo procentowy rozkład przynależności do wszystkich trzech grup naraz (np. `49.8% Ekonomiczny / 40.6% Standardowy / 9.7% Premium`). Na karcie ogłoszenia i w panelu analitycznym admina od razu widać, czy oferta leży pewnie w jednym segmencie, czy jest „na granicy” (`czy_graniczna: true` przy pewności `< 65%`).
   - **Jak działa model i `python/models/fcm_model.joblib`:**
     - Model korzysta z 5 cech: `metraz`, `cena`, `liczba_pokoi`, `czynsz` oraz automatycznie wyliczanej **`cena_m2`** (`cena / metraz`), dzięki czemu na podział wpływa zarówno budżet całkowity, jak i standard/cena za metr. Przed grupowaniem `StandardScaler` wyrównuje ich skalę (żeby cena rzędu `620 000 PLN` nie zdominowała metrażu rzędu `60 m²`).
     - `POST /api/ai/train-fcm` (lub `python klastrowanie_fcm.py`) trenuje FCM (`c=3`, domyślnie `m=2.0`) na ofertach z PostgreSQL i zapisuje centroidy + skaler do `python/models/fcm_model.joblib`. Przy zapytaniu `POST /api/ai/predict-fcm` Flask od razu wczytuje gotowy plik `.joblib` (a jeśli go jeszcze nie ma na dysku, sam go wytrenuje przy pierwszym wywołaniu).
   - **Co mówią metryki `FPC` i `Silhouette` na naszych 220 ofertach:**
     - **`FPC` (Fuzzy Partition Coefficient, zakres `0.33–1.0` dla 3 grup):** pokazuje, jak wyraźny jest podział (`1.0` = sztywne grupy bez rozmycia, `0.33` = kompletny chaos po równo w każdym klastrze). Nasze **`0.72`** (przy `m=2.0`) to bardzo dobry wynik — główne segmenty są wyraźne, a `28` ofert granicznych zachowuje czytelny rozkład mieszany.
     - **`Silhouette Score` (zakres `-1..1`):** mierzy spójność ofert wewnątrz segmentu względem sąsiednich grup. Wynik **`~0.46`** na ciągłych danych cenowych rynku nieruchomości oznacza solidną, wyraźną segmentację.
     - **Realne segmenty po odwróceniu standaryzacji (220 ofert z PostgreSQL, `m=2.0`):**

       | `klastr_id` / Segment | Liczba ofert | Śr. metraż | Śr. cena (za m²)                  | Śr. pokoje / czynsz     |
       | :-------------------- | :----------- | :--------- | :-------------------------------- | :---------------------- |
       | `0` — **Ekonomiczny** | `67` szt.    | `37.27 m²` | `334 868 PLN` (`8 807 PLN/m²`)    | `1.54` pok. / `363 PLN` |
       | `1` — **Standardowy** | `101` szt.   | `60.48 m²` | `639 156 PLN` (`10 575 PLN/m²`)   | `2.77` pok. / `598 PLN` |
       | `2` — **Premium**     | `52` szt.    | `85.81 m²` | `1 151 510 PLN` (`13 846 PLN/m²`) | `3.74` pok. / `879 PLN` |

     - **Eksperyment rozmycia `m` (raport ISI):** `m=1.5` daje ostrzejsze granice (`FPC 0.89`, `Silhouette 0.47`, `13` ofert granicznych), domyślne `m=2.0` daje naturalną miękkość (`FPC 0.72`, `28` granicznych), a `m=2.5` mocno rozmywa granice (`FPC 0.58`, `75` granicznych).

   - **Trening w terminalu (wypisuje segmenty i porównanie `m=1.5 / 2.0 / 2.5`):**

   ```powershell
   docker exec analityk_python python klastrowanie_fcm.py
   ```

   - **PowerShell — trening FCM z PostgreSQL przez Flask (`POST /api/ai/train-fcm`):**

   ```powershell
   Invoke-RestMethod -Uri http://localhost:5000/api/ai/train-fcm -Method Post -ContentType "application/json" -Body "{}" | ConvertTo-Json -Depth 5
   ```

   - **PowerShell — przypisanie pojedynczego mieszkania do klastra (`POST /api/ai/predict-fcm`):**
     - W PowerShellu lub **Postmanie / Thunder Clientcie** (`POST http://localhost:5000/api/ai/predict-fcm`) możesz podmieniać następujące pola w JSON-ie (`cena_m2` wylicza się automatycznie):
       - `metraz` — liczba `> 0` (wymagane, np. `34`, `46`, `60`, `90`),
       - `cena` — liczba `> 0`, pełna cena mieszkania w PLN (wymagane, np. `300000`, `450000`, `620000`, `1200000`),
       - `liczba_pokoi` — liczba całkowita `> 0` (wymagane, np. `1`, `2`, `3`, `4`),
       - `czynsz` — liczba `>= 0` (opcjonalne, np. `330`, `590`, `920`; jeśli pominiesz to pole, imputer wstawi medianę).
     - Przykład 1 — mały lokal (`34 m2`, `300 tys. PLN`, `1 pokój`, `czynsz 330` -> `Ekonomiczny`, ok. `87%` pewności):

   ```powershell
   Invoke-RestMethod -Uri http://localhost:5000/api/ai/predict-fcm -Method Post -ContentType "application/json" -Body '{"metraz":34,"cena":300000,"liczba_pokoi":1,"czynsz":330}' | ConvertTo-Json -Depth 4
   ```

   - Przykład 2 — mieszkanie graniczne bez podanego czynszu (`46 m2`, `450 tys. PLN`, `2 pokoje` -> `czy_graniczna: true`, rozkład ok. `60%` Ekonomiczny / `36%` Standardowy):

   ```powershell
   Invoke-RestMethod -Uri http://localhost:5000/api/ai/predict-fcm -Method Post -ContentType "application/json" -Body '{"metraz":46,"cena":450000,"liczba_pokoi":2}' | ConvertTo-Json -Depth 4
   ```

   - Przykład 3 — apartament Premium (`90 m2`, `1 200 tys. PLN`, `4 pokoje`, `czynsz 920` -> `Premium`, ok. `94%` pewności):

   ```powershell
   Invoke-RestMethod -Uri http://localhost:5000/api/ai/predict-fcm -Method Post -ContentType "application/json" -Body '{"metraz":90,"cena":1200000,"liczba_pokoi":4,"czynsz":920}' | ConvertTo-Json -Depth 4
   ```

   - **PowerShell — test walidacji błędnych danych (`HTTP 422`):**

   ```powershell
   curl.exe -i -X POST http://localhost:5000/api/ai/predict-fcm -H "Content-Type: application/json" -d '{\"metraz\":-5,\"cena\":0}'
   ```

9. **Przetestuj wykrywanie anomalii algorytmem DBSCAN (`#82`):**
   - **Jak to działa:** DBSCAN grupuje mieszkania leżące blisko siebie pod względem metrażu, ceny, liczby pokoi, czynszu i ceny za m². Na naszych `220` ofertach znajduje `4` gęste grupy (kawalerki `30` szt., 2-pok. `66` szt., 3-pok. `75` szt., 4-pok. `32` szt.), a `17` odstających cenowo lokali oznacza jako anomalie z etykietą `-1`. Wynik zapisuje w `python/models/dbscan_model.joblib`.
   - **Co oznaczają parametry:** `eps=0.80` to maksymalna odległość między sąsiednimi mieszkaniami (po standaryzacji), a `min_samples=5` to minimalna liczba lokali potrzebna do utworzenia grupy. Gdy wpiszesz w komendzie puste `{}`, Flask użyje domyślnych ustawień i policzy wszystko na ofertach z bazy PostgreSQL. Możesz też podać własne wartości, np. `{"eps": 0.9, "min_samples": 4}`.
   - **Trening w terminalu (wypisuje klastry, top anomalii `-1` oraz tabelę siatki `eps`/`min_samples`):**

   ```powershell
   docker exec analityk_python python klastrowanie_dbscan.py
   ```

   - **PowerShell (trening DBSCAN przez API Flaska):**

   ```powershell
   Invoke-RestMethod -Uri http://localhost:5000/api/ai/train-dbscan -Method Post -ContentType "application/json" -Body "{}" | ConvertTo-Json -Depth 5
   ```

10. **Przetestuj przypisywanie klastra dla nowej oferty (`#83` — `POST /api/ai/assign-cluster`):**

- **Jak liczymy Silhouette Score (`0.4308`):** anomalie (`-1`) to pojedyncze skrajne oferty rozrzucone po rynku, więc przy ocenie spójności grup najpierw je pomijamy i liczymy wynik dla `203` zwykłych mieszkań w `4` klastrach.
- **Do czego służy ten endpoint:** Laravel wywołuje go przy dodawaniu lub edycji ogłoszenia. Najpierw DBSCAN sprawdza, czy mieszkanie nie jest anomalią cenową (jeśli tak, zwraca `klastr_id: -1` i `czy_anomalia: true`). Dla zwykłego mieszkania zwraca segment z Fuzzy C-Means (`0 = Ekonomiczny`, `1 = Standardowy`, `2 = Premium`) razem z rozkładem procentowym.
- **Co możesz zmieniać w JSON-ie:** `metraz` (`> 0`), `cena` (`> 0`), `liczba_pokoi` (całkowite `> 0`) i opcjonalnie `czynsz` (`>= 0`).
- **PowerShell (zwykła oferta, zwraca `czy_anomalia: false` i segment `Standardowy`):**

```powershell
Invoke-RestMethod -Uri http://localhost:5000/api/ai/assign-cluster -Method Post -ContentType "application/json" -Body '{"metraz":55,"cena":540000,"liczba_pokoi":3,"czynsz":520}' | ConvertTo-Json -Depth 4
```

- **PowerShell (anomalia cenowa, zwraca `klastr_id: -1` i `czy_anomalia: true`):**

```powershell
Invoke-RestMethod -Uri http://localhost:5000/api/ai/assign-cluster -Method Post -ContentType "application/json" -Body '{"metraz":55,"cena":1950000,"liczba_pokoi":2,"czynsz":950}' | ConvertTo-Json -Depth 4
```

- **PowerShell (błędne dane, zwraca `HTTP 422`):**

```powershell
curl.exe -i -X POST http://localhost:5000/api/ai/assign-cluster -H "Content-Type: application/json" -d '{\"metraz\":-5,\"cena\":0,\"liczba_pokoi\":2.5}'
```

11. **Przetestuj klasteryzację K-Means (`#26`, `#28`):**

- **Jak działa model:** `klastrowanie_kmeans.py` dzieli oferty na `k=3` sztywne grupy (`0 = Ekonomiczny`, `1 = Standardowy`, `2 = Premium`) na tych samych 5 wystandaryzowanych cechach co FCM i zapisuje wynik w `python/models/kmeans_model.joblib`. Służy jako punkt odniesienia do porównania z rozmytym FCM w kolejnym kroku.
- **Wyniki na 220 ofertach z bazy (`Silhouette = 0.4765`, `Inertia = 355.94`):**
  - `Inertia` mówi, jak ciasne są grupy (im mniej, tym bliżej siebie leżą oferty w klastrze).
  - `14` drogich anomalii zabrało dla siebie cały 3. klaster `Premium` (śr. `1.78 mln PLN`), przez co zwykłe mieszkania skupiły się w dwóch pierwszych grupach (`73` i `133` szt.). Dlatego w samej aplikacji do wyceny segmentu lepiej sprawdza się połączenie FCM i DBSCAN.
  - Po wyrównaniu skal przez `StandardScaler` dokładnie `90` z `220` ofert (`40.91%`) zmienia swoją grupę w porównaniu do danych bez skalowania.
- **Centroidy K-Means (`k=3`):**

  | `klastr_id` / Segment | Liczba ofert | Śr. metraż | Śr. cena (za m²)                  | Śr. pokoje / czynsz     |
  | :-------------------- | :----------- | :--------- | :-------------------------------- | :---------------------- |
  | `0` — **Ekonomiczny** | `73` szt.    | `38.87 m²` | `338 639 PLN` (`8 650 PLN/m²`)    | `1.60` pok. / `374 PLN` |
  | `1` — **Standardowy** | `133` szt.   | `69.09 m²` | `755 224 PLN` (`10 793 PLN/m²`)   | `3.06` pok. / `680 PLN` |
  | `2` — **Premium**     | `14` szt.    | `61.27 m²` | `1 776 289 PLN` (`28 962 PLN/m²`) | `2.93` pok. / `838 PLN` |

- **Eksperyment liczby klastrów `k` (220 ofert, po standaryzacji):**
  - `k=2`: `Silhouette = 0.5195`, `Inertia = 560.45` (`163 / 57`)
  - `k=3`: `Silhouette = 0.4765`, `Inertia = 355.94` (`73 / 133 / 14`)
  - `k=4`: `Silhouette = 0.5315`, `Inertia = 173.08` (`65 / 101 / 40 / 14`)
  - `k=5`: `Silhouette = 0.5133`, `Inertia = 139.58` (`30 / 40 / 96 / 40 / 14`)
  - `k=6`: `Silhouette = 0.5221`, `Inertia = 114.56` (`30 / 40 / 70 / 27 / 39 / 14`)
- **Trening i pełny raport eksperymentów w terminalu:**

```powershell
docker exec analityk_python python klastrowanie_kmeans.py
```

12. **Przetestuj pełne przeliczenie modeli i porównanie FCM vs K-Means (`#84`):**

- **Do czego to służy:** w panelu administratora przycisk „Przelicz modele” wywołuje jeden endpoint `POST /api/ai/retrain-and-evaluate`. Przelicza on od nowa na aktualnych ofertach regresję oraz wszystkie 3 modele klastrowania (FCM, K-Means, DBSCAN), porównuje FCM z K-Means i zwraca gotową listę `klastr_id` do zapisania w bazie.
- **Wynik porównania FCM vs K-Means na naszych 220 ofertach:** zgodność przypisań wynosi `79.09%` (`174/220` ofert, `ARI = 0.5582`). Różnica wynika głównie z tego, że w K-Means `14` anomalii przejęło klaster `Premium`, a w FCM zostały tam zwykłe duże mieszkania (`52` szt.).
- **Przeliczenie w terminalu:**

```powershell
docker exec analityk_python python ewaluacja.py
```

- **PowerShell (przeliczenie wszystkich modeli przez API Flaska):**

```powershell
Invoke-RestMethod -Uri http://localhost:5000/api/ai/retrain-and-evaluate -Method Post -ContentType "application/json" -Body "{}" | ConvertTo-Json -Depth 4
```

> **Jak zdobyć `TOKEN` / `TOKEN_ADMIN` do zapytań w punktach 13–20:**
> Wyślij żądanie logowania (`admin@analityk.pl` / `Admin123!` daje `TOKEN_ADMIN`, a `user@analityk.pl` / `User123!` daje `TOKEN` zwykłego użytkownika) i skopiuj wartość pola `token` z odpowiedzi JSON (więcej o autoryzacji w punkcie 17):
>
> ```powershell
> curl.exe -X POST http://localhost:8000/api/auth/login -H "Content-Type: application/json" -H "Accept: application/json" -d '{\"email\":\"admin@analityk.pl\",\"password\":\"Admin123!\"}'
> ```

13. **API spółdzielni (`#35`):**

Dodawanie, edycja i usuwanie spółdzielni mieszkaniowych wraz z przypisywaniem osiedli (`osiedla_ids`) oraz podgląd zgłoszeń dla wybranej spółdzielni. Bez tego nie da się utrzymać aktualnych stawek bazowych czynszu w bazie.

Endpointy:

- `GET /api/spoldzielnie` — lista spółdzielni z osiedlami i liczbą ofert/zgłoszeń (publiczny)
- `GET /api/spoldzielnie/{id}` — szczegóły jednej spółdzielni (publiczny)
- `POST /api/spoldzielnie` — dodanie nowej spółdzielni (`admin`, wymaga `Bearer Token`, `nazwa` unikalna, `aktualny_czynsz_m2 > 0`)
- `PUT /api/spoldzielnie/{id}` — edycja spółdzielni i jej osiedli (`admin`, wymaga `Bearer Token`)
- `DELETE /api/spoldzielnie/{id}` — usunięcie spółdzielni (`admin`, wymaga `Bearer Token`)
- `GET /api/spoldzielnie/{id}/zgloszenia` — zgłoszenia czynszu dla danej spółdzielni (publiczny)

Jak sprawdzić:

- Podgląd (`GET`) można otworzyć od razu w przeglądarce:
  - http://localhost:8000/api/spoldzielnie
  - http://localhost:8000/api/spoldzielnie/1/zgloszenia
- Dodanie, edycja i usunięcie wymagają `TOKEN_ADMIN` uzyskanego z `POST /api/auth/login` (punkt 17):

```powershell
curl.exe -X POST http://localhost:8000/api/spoldzielnie -H "Authorization: Bearer TOKEN_ADMIN" -H "Content-Type: application/json" -H "Accept: application/json" -d '{\"nazwa\":\"Testowa SM\",\"skrot\":\"TSM\",\"aktualny_czynsz_m2\":9.90,\"osiedla_ids\":[1,2]}'
```

- Edycja i usunięcie (podstaw `id` z odpowiedzi wyżej oraz `TOKEN_ADMIN`):

```powershell
curl.exe -X PUT http://localhost:8000/api/spoldzielnie/6 -H "Authorization: Bearer TOKEN_ADMIN" -H "Content-Type: application/json" -H "Accept: application/json" -d '{\"aktualny_czynsz_m2\":10.45,\"osiedla_ids\":[3]}'
```

```powershell
curl.exe -X DELETE http://localhost:8000/api/spoldzielnie/6 -H "Authorization: Bearer TOKEN_ADMIN" -H "Accept: application/json"
```

Co można zmieniać w polach JSON:

- `nazwa` — pełna nazwa spółdzielni (musi być unikalna; duplikat zwróci `422`)
- `skrot` — opcjonalny skrót (np. `TSM`, `RSM`)
- `aktualny_czynsz_m2` — stawka czynszu w zł za m² (musi być `> 0`; na jej podstawie system wykrywa zmiany czynszu)
- `strona_www` — opcjonalny adres strony spółdzielni (musi być poprawnym URL-em)
- `osiedla_ids` — lista ID osiedli obsługiwanych przez spółdzielnię (np. `[1,2]`); przy `PUT` podmienia przypisania na nową listę
- numer na końcu URL-a (np. `/6` w `PUT`/`DELETE`) — ID spółdzielni, którą edytujesz albo usuwasz

14. **Zgłoszenia czynszu — SFWP i zatwierdzanie (`#43`):**

Przeglądanie zgłoszeń zmian czynszu (filtrowanie, wyszukiwanie, sortowanie, paginacja) oraz zatwierdzanie lub odrzucanie nowej stawki. Po zatwierdzeniu system aktualizuje `aktualny_czynsz_m2` wybranej spółdzielni.

Endpointy:

- `GET /api/zgloszenia-czynszu` — lista zgłoszeń z sortowaniem, filtrowaniem, wyszukiwaniem i paginacją (wymaga zalogowanego użytkownika — `Bearer Token`)
- `GET /api/zgloszenia-czynszu/{id}` — szczegóły jednego zgłoszenia (wymaga `Bearer Token`)
- `POST /api/zgloszenia-czynszu/{id}/zatwierdz` — zmienia status na `zatwierdzone` i aktualizuje `aktualny_czynsz_m2` spółdzielni (`admin`, wymaga `Bearer Token`)
- `POST /api/zgloszenia-czynszu/{id}/odrzuc` — zmienia status na `odrzucone` (stawka spółdzielni bez zmian, `admin`, wymaga `Bearer Token`)

Parametry do `GET /api/zgloszenia-czynszu`:

- filtrowanie: `status` (`oczekujace` / `zatwierdzone` / `odrzucone`), `spoldzielnia_id`, `osiedle_id`, `data_od`, `data_do` (`YYYY-MM-DD`), `stawka_min`, `stawka_max`
- wyszukiwanie: `q` (szuka w komentarzu, nazwie/skrócie spółdzielni i nazwisku użytkownika)
- sortowanie i strony: `sort_by` (`data_zgloszenia`, `nowa_stawka`, `status`, `id`), `sort_dir` (`asc`/`desc`), `per_page`, `page`

Jak sprawdzić (podstaw `TOKEN` zalogowanego użytkownika lub `TOKEN_ADMIN` z `POST /api/auth/login`, bez tokena zwraca `401`):

- Podgląd listy i filtrów w PowerShellu:

```powershell
curl.exe -X GET "http://localhost:8000/api/zgloszenia-czynszu?status=oczekujace&sort_by=nowa_stawka&sort_dir=asc" -H "Authorization: Bearer TOKEN" -H "Accept: application/json"
```

```powershell
curl.exe -X GET "http://localhost:8000/api/zgloszenia-czynszu?data_od=2026-12-01&data_do=2026-12-31&q=rsm" -H "Authorization: Bearer TOKEN" -H "Accept: application/json"
```

- Zatwierdzenie lub odrzucenie zgłoszenia jako `admin` (uwaga: zmienia status w bazie, ponowne wywołanie zwróci `422`):

```powershell
curl.exe -X POST http://localhost:8000/api/zgloszenia-czynszu/1/zatwierdz -H "Authorization: Bearer TOKEN_ADMIN" -H "Content-Type: application/json" -H "Accept: application/json" -d '{\"komentarz\":\"Potwierdzone\"}'
```

```powershell
curl.exe -X POST http://localhost:8000/api/zgloszenia-czynszu/3/odrzuc -H "Authorization: Bearer TOKEN_ADMIN" -H "Content-Type: application/json" -H "Accept: application/json" -d '{\"komentarz\":\"Bledna kwota\"}'
```

Co można zmieniać w tych wywołaniach:

- numer w URL-u (`/1/` lub `/3/`) — ID zgłoszenia z tabeli `zgloszenia_czynszu` (musi mieć status `oczekujace`, inaczej zwróci `422`)
- `komentarz` — opcjonalna notatka administratora (zapisuje się w zgłoszeniu; jeśli pominiesz to pole, zostanie oryginalny komentarz użytkownika)
- `/zatwierdz` vs `/odrzuc` — pierwsze zmienia status na `zatwierdzone` i nadpisuje `aktualny_czynsz_m2` spółdzielni nową stawką; drugie ustawia `odrzucone` i nie rusza stawki spółdzielni

15. **Przeliczanie modeli AI i statystyki admina (`#44`):**

Łączy Laravela z Flaskiem na ofertach z bazy: przelicza modele na nowo, zapisuje segmenty (`klastr_id` od `-1` do `2`) w tabeli `ogloszenia` i zwraca statystyki pod wykresy w panelu admina.

Endpointy (oba wymagają roli `admin` i `Bearer Token`):

- `POST /api/admin/analiza/przelicz` — wysyła aktywne oferty z bazy do Flaska (`/api/ai/retrain-and-evaluate`), zapisuje `klastr_id` w PostgreSQL i odkłada raport metryk (`MAE`, `RMSE`, `Silhouette`, `FCM vs K-Means`, lista anomalii)
- `GET /api/admin/analiza/statystyki` — zwraca aktualny rozkład segmentów z bazy, średnie ceny po osiedlach, wykryte anomalie (`klastr_id = -1`) oraz ostatni raport metryk

Jak sprawdzić (podstaw `TOKEN_ADMIN` z `POST /api/auth/login`, bez tokena zwraca `401`):

- Podgląd statystyk w PowerShellu:

```powershell
curl.exe -X GET http://localhost:8000/api/admin/analiza/statystyki -H "Authorization: Bearer TOKEN_ADMIN" -H "Accept: application/json"
```

- Przeliczenie modeli i zapis segmentów w bazie (może potrwać kilka sekund):

```powershell
curl.exe -X POST http://localhost:8000/api/admin/analiza/przelicz -H "Authorization: Bearer TOKEN_ADMIN" -H "Accept: application/json"
```

16. **Dokumentacja API — Swagger UI (`#46`):**

Interaktywna dokumentacja backendu w przeglądarce (wymóg na AI2), żeby można było sprawdzić endpointy bez uruchamiania Reacta i bez pisania komend w terminalu.

Gdzie otworzyć:

- Swagger UI (z przełącznikiem definicji w górnym pasku): http://localhost:8000/api/documentation
- Pliki OpenAPI YAML per osoba:
  - Dominik (`#46`): http://localhost:8000/api/openapi/dominik.yaml (`laravel/public/openapi/dominik.yaml`)
  - Kamil (`#87`): http://localhost:8000/api/openapi/kamil.yaml (`laravel/public/openapi/kamil.yaml`)
  - Nikolas (`#88`): http://localhost:8000/api/openapi/nikolas.yaml (`laravel/public/openapi/nikolas.yaml`)

Jak sprawdzić:

- Otwórz http://localhost:8000/api/documentation w przeglądarce.
- Endpointy publiczne (`GET /spoldzielnie`, `GET /osiedla`, `GET /ogloszenia`) możesz wywołać od razu (`Try it out` -> `Execute`).
- Dla endpointów chronionych (`GET /zgloszenia-czynszu`, `GET /admin/analiza/statystyki`, `POST/PUT/DELETE`) pobierz najpierw token z `POST /api/auth/login` i wpisz go w przycisk `Authorize` (`Bearer <token>`).

17. **Autoryzacja, role, reset hasła i TOTP 2FA (`#30`, `#31`, `#32`, `#33`):**

Rejestracja i logowanie oparte na **Laravel Sanctum** (tokeny Bearer, hashowanie `bcrypt`), obsługa ról (`admin` / `user`), autoryzacja zasobów przez `Laravel Policies` (`OgloszeniePolicy`, `UlubionePolicy`), reset hasła niezalogowanego użytkownika oraz uwierzytelnianie dwuskładnikowe **TOTP** (Google Authenticator).

Endpointy:

- `POST /api/auth/register` — rejestracja nowego konta (`name`, `email`, `password`, `password_confirmation`)
- `POST /api/auth/login` — logowanie (`email`, `password` oraz opcjonalnie `totp_code`, gdy 2FA jest aktywne)
- `POST /api/auth/logout` — wylogowanie i unieważnienie bieżącego tokenu (wymaga `Bearer Token`)
- `GET /api/user` — pobranie danych aktualnie zalogowanego użytkownika (wymaga `Bearer Token`)
- `POST /api/auth/forgot-password` — wygenerowanie tokenu resetu hasła (`email`; w środowisku `local` token i link zapisują się w `storage/logs/laravel.log` oraz są zwracane jako `dev_token`)
- `POST /api/auth/reset-password` — ustawienie nowego hasła (`email`, `token`, `password`, `password_confirmation`)
- `POST /api/auth/totp/setup` — wygenerowanie sekretu TOTP oraz linku QR `otpauth://totp/...` (wymaga `Bearer Token`)
- `POST /api/auth/totp/enable` — aktywacja 2FA po wpisaniu pierwszego 6-cyfrowego kodu z aplikacji (`code`, wymaga `Bearer Token`)
- `POST /api/auth/totp/disable` — wyłączenie 2FA po potwierdzeniu kodem (`code`, wymaga `Bearer Token`)

Jak sprawdzić:

- Logowanie na konto startowe administratora lub użytkownika (zwraca `token` do nagłówka `Authorization: Bearer <token>`):

```powershell
curl.exe -X POST http://localhost:8000/api/auth/login -H "Content-Type: application/json" -H "Accept: application/json" -d '{\"email\":\"admin@analityk.pl\",\"password\":\"Admin123!\"}'
```

18. **API osiedli i zasób zagnieżdżony (`#85`):**

Przeglądanie osiedli Rzeszowa (wraz z obrysem GeoJSON i przypisanymi spółdzielniami), pobieranie aktywnych ogłoszeń z wybranego osiedla oraz CRUD osiedli dla administratora (`Bearer Token`).

Endpointy:

- `GET /api/osiedla` — lista wszystkich osiedli z obrysami GeoJSON, spółdzielniami i liczbą ofert
- `GET /api/osiedla/{osiedle}` — szczegóły jednego osiedla
- `GET /api/osiedla/{osiedle}/ogloszenia` — aktywne ogłoszenia przypisane do danego osiedla (paginacja `per_page`)
- `POST /api/osiedla` — dodanie nowego osiedla (`admin`)
- `PUT /api/osiedla/{osiedle}` — edycja osiedla i powiązanych spółdzielni (`admin`)
- `DELETE /api/osiedla/{osiedle}` — usunięcie osiedla (`admin`)

Jak sprawdzić:

- Podgląd (`GET`) można otworzyć od razu w przeglądarce:
  - http://localhost:8000/api/osiedla
  - http://localhost:8000/api/osiedla/1
  - http://localhost:8000/api/osiedla/1/ogloszenia?per_page=5

19. **API ogłoszeń — CRUD i SFWP (`#36`):**

Publiczny katalog ogłoszeń z backendowym **SFWP** (sortowanie, filtrowanie, wyszukiwanie, paginacja), szczegółami oferty wzbogaconymi o wektor przynależności **FCM** z Flaska oraz CRUD chroniony przez `auth:sanctum` i `OgloszeniePolicy` (ochrona przed IDOR).

Endpointy:

- `GET /api/ogloszenia` — lista aktywnych ofert z SFWP (`cena_min`, `cena_max`, `metraz_min`, `metraz_max`, `liczba_pokoi`, `liczba_pokoi_min`, `liczba_pokoi_max`, `osiedle_id`, `spoldzielnia_id`, `klastr_id`, `q`, `sort_by`, `sort_dir`, `per_page`, `page`)
- `GET /api/ogloszenia/{ogloszenie}` — szczegóły oferty wraz z obiektem `fcm` (przynależności procentowe z `/api/ai/assign-cluster`, z bezpiecznym fallbackiem `null`)
- `POST /api/ogloszenia` — dodanie nowego ogłoszenia (wymaga `Bearer Token`)
- `PUT /api/ogloszenia/{ogloszenie}` — edycja własnego ogłoszenia lub dowolnego jako `admin` (`Bearer Token`)
- `DELETE /api/ogloszenia/{ogloszenie}` — usunięcie własnego ogłoszenia lub dowolnego jako `admin` (`Bearer Token`)

Jak sprawdzić:

- Podgląd (`GET`) można otworzyć od razu w przeglądarce:
  - http://localhost:8000/api/ogloszenia
  - http://localhost:8000/api/ogloszenia?osiedle_id=1&sort_by=cena&sort_dir=asc&per_page=5
  - http://localhost:8000/api/ogloszenia/1

20. **Dynamiczne obrazki ogłoszeń (`#37`):**

Upload, walidacja (`jpg`, `jpeg`, `png`, `webp`, max `2 MB`), zapis na dysku backendu (`storage/app/public/ogloszenia`), zwracanie pełnego adresu `obrazek_url` w `OgloszenieResource` oraz bezpieczna podmiana i usuwanie plików przez właściciela lub `admin`.

Endpointy:

- `POST /api/ogloszenia` — obsługuje także pole plikowe `obrazek` w `multipart/form-data` (albo zewnętrzny `url`)
- `POST /api/ogloszenia/{ogloszenie}/obrazek` — wgranie lub podmiana zdjęcia oferty (`Bearer Token`, pole `obrazek`)
- `DELETE /api/ogloszenia/{ogloszenie}/obrazek` — usunięcie zdjęcia z oferty i z dysku (`Bearer Token`)

Jak sprawdzić (podstaw `TOKEN` z logowania oraz `ID` własnej oferty):

```powershell
curl.exe -X POST http://localhost:8000/api/ogloszenia/1/obrazek -H "Authorization: Bearer TOKEN" -H "Accept: application/json" -F "obrazek=@sciezka_do_pliku.jpg"
```

21. **Automatyczne wykrywanie zmian czynszu (`#40`):**

Przy dodawaniu (`POST /api/ogloszenia`) lub edycji (`PUT /api/ogloszenia/{id}`) oferty ze wskazaną spółdzielnią i czynszem backend wylicza `czynsz / metraz` i porównuje z `spoldzielnie.aktualny_czynsz_m2`. Przy różnicy `>= 0.05 zl/m2` tworzy oczekujący rekord w `zgloszenia_czynszu` i zwraca sekcję `zgloszenie_czynszu` w odpowiedzi JSON.

Jak sprawdzić krok po kroku:

- **Krok 1 (Przed):** sprawdź aktualne stawki spółdzielni, istniejące zgłoszenia oraz wybierz dowolną ofertę przypisaną do użytkownika `user@analityk.pl` (`uzytkownik_id = 2`, tylko potrzebne kolumny):

```powershell
docker exec analityk_postgres psql -U postgres -d analityk_nieruchomosci -c "SELECT id, skrot, aktualny_czynsz_m2 FROM spoldzielnie ORDER BY id;"
```

```powershell
docker exec analityk_postgres psql -U postgres -d analityk_nieruchomosci -c "SELECT o.id, o.uzytkownik_id, o.spoldzielnia_id, s.skrot, o.metraz, o.czynsz, ROUND(o.czynsz / o.metraz, 2) AS stawka_m2 FROM ogloszenia o JOIN spoldzielnie s ON s.id = o.spoldzielnia_id WHERE o.uzytkownik_id = 2 ORDER BY o.id LIMIT 5;"
```

- **Krok 2 (Akcja — edycja lub dodanie oferty):** zaloguj się jako `user@analityk.pl` (`TOKEN`) i zaktualizuj `czynsz` wybranego mieszkania z kroku 1 (np. ID `1`, podstaw swoje ID i kwotę tak, aby `czynsz / metraz` różniło się od stawki spółdzielni):

```powershell
curl.exe -X PUT http://localhost:8000/api/ogloszenia/1 -H "Authorization: Bearer TOKEN" -H "Content-Type: application/json" -H "Accept: application/json" -d '{\"czynsz\":950}'
```

- **Krok 3 (Po):** sprawdź w bazie lub przez `GET /api/zgloszenia-czynszu` (z `TOKEN` lub `TOKEN_ADMIN`), że pojawiło się nowe zgłoszenie ze statusem `oczekujace`:

```powershell
docker exec analityk_postgres psql -U postgres -d analityk_nieruchomosci -c "SELECT id, uzytkownik_id, spoldzielnia_id, nowa_stawka, status, data_zgloszenia FROM zgloszenia_czynszu ORDER BY id DESC LIMIT 5;"
```

- **Ewentualności / inne scenariusze:**
  - oferta bez spółdzielni (`spoldzielnia_id = null`) lub bez czynszu (`czynsz = null`): brak zgłoszenia (`wykryto_zmiane: false`, `powod: brak_spoldzielni_lub_czynszu`),
  - różnica mniejsza niż `0.05 zl/m2`: brak zgłoszenia (`wykryto_zmiane: false`, `powod: stawka_zgodna`),
  - ponowne wysłanie tej samej nowej stawki dla tej samej spółdzielni przy istniejącym `oczekujace`: nie dubluje rekordu (`utworzono_zgloszenie: false`, zwraca ID istniejącego zgłoszenia).

22. **CRUD użytkowników w panelu admina (`#42`):**

Zarządzanie kontami użytkowników z poziomu administratora (`Bearer Token`, rola `admin`), obsługa **SFWP** na liście użytkowników, zmiana roli (`admin` / `user`), blokowanie/odblokowywanie konta (z unieważnieniem tokenów Sanctum i blokadą logowania) oraz blokada usunięcia, zablokowania lub degradacji własnego konta administratora (`HTTP 422`).

Endpointy:

- `GET /api/admin/uzytkownicy` — lista użytkowników z SFWP (`rola`, `zablokowany`, `q`/`szukaj`, `sort_by`, `sort_dir`, `per_page`, `page`)
- `POST /api/admin/uzytkownicy` — utworzenie nowego konta przez administratora (`name`, `email`, `password`, `password_confirmation`, `rola`)
- `GET /api/admin/uzytkownicy/{uzytkownik}` — szczegóły użytkownika wraz z liczbą ogłoszeń, ulubionych i zgłoszeń czynszu
- `PUT/PATCH /api/admin/uzytkownicy/{uzytkownik}` — edycja danych użytkownika (oraz opcjonalnie hasła, roli lub blokady)
- `PATCH /api/admin/uzytkownicy/{uzytkownik}/rola` — zmiana roli (`admin` / `user`)
- `PATCH /api/admin/uzytkownicy/{uzytkownik}/blokada` — zablokowanie lub odblokowanie konta (`zablokowany: true/false`)
- `DELETE /api/admin/uzytkownicy/{uzytkownik}` — usunięcie użytkownika (z wyjątkiem własnego konta admina)

Jak sprawdzić (podstaw `TOKEN_ADMIN` z logowania):

```powershell
curl.exe -X GET "http://localhost:8000/api/admin/uzytkownicy?rola=user&per_page=5" -H "Authorization: Bearer TOKEN_ADMIN" -H "Accept: application/json"
```

```powershell
curl.exe -X PATCH http://localhost:8000/api/admin/uzytkownicy/2/blokada -H "Authorization: Bearer TOKEN_ADMIN" -H "Content-Type: application/json" -H "Accept: application/json" -d '{\"zablokowany\":true}'
```

23. **Podstawa frontendu w Reactcie, motywy i strona główna (`#49`):**

Konfiguracja routingu, klienta Axios z obsługą tokenu `Bearer`, mapy Leaflet i wykresów, przełącznik motywu (`Jasny` / `Ciemny`) oraz języka (`PL` / `EN`) zapisywane w `localStorage`, a także strona główna pobierająca dane z Laravela.

Wykorzystywane endpointy na stronie głównej:

- `GET /api/osiedla` — obrysy GeoJSON 15 osiedli i średnie ceny za m²
- `GET /api/ogloszenia?per_page=6&sort_by=created_at&sort_dir=desc` — 6 najnowszych aktywnych ogłoszeń oraz łączna liczba ofert na stronie głównej (`ListingCard`)
- `GET /api/spoldzielnie` — tabela stawek czynszu w 5 spółdzielniach

Jak sprawdzić:

- Otwórz `http://localhost:5173`, sprawdź mapę osiedli, tabelę spółdzielni, karty ofert oraz przełączniki motywu i języka.
- Uruchom sprawdzenie kodu i build w kontenerze `analityk_frontend`:

```powershell
docker exec analityk_frontend npm run lint
```

```powershell
docker exec analityk_frontend npm run build
```

24. **Widoki błędów HTTP, loadery i walidacja formularzy (`#50`):**

Wspólne widoki błędów HTTP, nakładka blokująca klikanie podczas zapytań oraz formularze z `noValidate` przekazujące walidację do Laravela (`422`).

Dostępne widoki błędów w przeglądarce:

- `http://localhost:5173/blad/400` — nieprawidłowe żądanie
- `http://localhost:5173/blad/401` — wymagane logowanie
- `http://localhost:5173/blad/403` — brak uprawnień
- `http://localhost:5173/blad/404` — nie znaleziono strony
- `http://localhost:5173/blad/405` — niedozwolona metoda żądania
- `http://localhost:5173/blad/413` — zbyt duży rozmiar danych
- `http://localhost:5173/blad/422` — błędy walidacji formularza
- `http://localhost:5173/blad/429` — zbyt wiele żądań
- `http://localhost:5173/blad/500` — błąd serwera lub aplikacji
- `http://localhost:5173/blad/502` — błąd bramy
- `http://localhost:5173/blad/503` — usługa chwilowo niedostępna
- `http://localhost:5173/blad/504` — przekroczono czas odpowiedzi

Jak sprawdzić:

- Otwórz powyższe adresy w przeglądarce i sprawdź przełącznik języka `PL / EN` oraz motywu.
- Sprawdź kod i build w kontenerze `analityk_frontend`:

```powershell
docker exec analityk_frontend npm run lint
```

```powershell
docker exec analityk_frontend npm run build
```

25. **Kalkulator wyceny AI i automatyczna wycena ofert (`#39`):**

Wycena mieszkania przez Flask AI dla gościa oraz automatyczne uzupełnianie `sugerowana_cena_ai` i `klastr_id` przy dodawaniu i edycji oferty.

Endpointy:
- `POST /api/wycena` — wycena po `metraz`, `liczba_pokoi`, `osiedle_id` lub `osiedle` (opcjonalnie `czynsz` i `model`); zwraca prognozę, porównanie modeli i różnicę względem średniej osiedla
- `POST /api/ogloszenia` i `PUT /api/ogloszenia/{ogloszenie}` — zapisują `sugerowana_cena_ai` i `klastr_id` z Flaska

Jak sprawdzić:

```powershell
Invoke-RestMethod -Uri http://localhost:8000/api/wycena -Method Post -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes('{"metraz":55,"liczba_pokoi":3,"osiedle_id":2}')) | ConvertTo-Json -Depth 4
```

- Test walidacji błędnych danych (`HTTP 422`):

```powershell
curl.exe -i -X POST http://localhost:8000/api/wycena -H "Content-Type: application/json" -H "Accept: application/json" -d '{\"metraz\":-10,\"liczba_pokoi\":0}'
```

26. **Ulubione oferty (`#86`):**

Zarządzanie listą zapisanych ogłoszeń zalogowanego użytkownika (`Bearer Token`, relacja M:N `ulubione` + `UlubionePolicy`).

Endpointy:
- `GET /api/ulubione` — lista aktywnych ulubionych ofert użytkownika (paginacja `per_page`)
- `POST /api/ulubione/{ogloszenie}` — dodanie oferty do ulubionych (`201`, ponowne wywołanie zwraca `200` bez duplikatu)
- `DELETE /api/ulubione/{ogloszenie}` — usunięcie oferty z ulubionych (`204`)

Jak sprawdzić (podstaw `TOKEN` z logowania):

```powershell
curl.exe -X GET http://localhost:8000/api/ulubione -H "Authorization: Bearer TOKEN" -H "Accept: application/json"
```

```powershell
curl.exe -X POST http://localhost:8000/api/ulubione/5 -H "Authorization: Bearer TOKEN" -H "Accept: application/json"
```

```powershell
curl.exe -X DELETE http://localhost:8000/api/ulubione/5 -H "Authorization: Bearer TOKEN" -H "Accept: application/json"
```

27. **Katalog ogłoszeń i szczegóły oferty z FCM (`#52`):**

Przeglądanie aktywnych ogłoszeń w Reactcie z backendowym SFWP (`GET /api/ogloszenia`), dual-range sliderami ceny i metrażu, wyborem osiedla, liczby pokoi, segmentu AI, sortowaniem, paginacją oraz widokiem szczegółów (`/oferty/:id`) pokazującym zdjęcia w oryginalnych proporcjach, porównanie z `sugerowana_cena_ai` i rozkład przynależności Fuzzy C-Means (`fcm`).

Widoki i trasy:

- `http://localhost:5173/` — 6 najnowszych ofert na stronie głównej (`ListingCard`)
- `http://localhost:5173/oferty` — pełny katalog ogłoszeń z filtrami SFWP zsynchronizowanymi z URL
- `http://localhost:5173/oferty/1` — szczegóły ogłoszenia, parametry lokalu, wycena AI oraz wykres przynależności FCM

Jak sprawdzić:

- Otwórz `http://localhost:5173/oferty` w przeglądarce i przetestuj suwaki ceny/metrażu, wybór osiedla, pokoi, sortowanie oraz przejście do szczegółów dowolnej oferty.
- Sprawdź kod i build w kontenerze `analityk_frontend`:

```powershell
docker exec analityk_frontend npm run lint
```

```powershell
docker exec analityk_frontend npm run build
```

28. **Interaktywna mapa Rzeszowa (`#53`):**

Interaktywna mapa Rzeszowa oparta na **Leaflet + OpenStreetMap** pokazująca piny aktualnie przefiltrowanych ofert, obrysy GeoJSON 15 osiedli (z możliwością włączenia/wyłączenia oraz filtrowania po kliknięciu wybranego osiedla), popup z podglądem oferty i przejściem do szczegółów oraz przełącznik kolorowania pinów (`Cena / m²`, `Klaster AI`, `Anomalie DBSCAN`) wraz z legendą.

Widok i trasa:

- `http://localhost:5173/mapa` — pełny widok mapy Rzeszowa z paskiem filtrów (`ListingsFilterBar`) i legendą

Jak sprawdzić:

- Otwórz `http://localhost:5173/mapa`, przetestuj tryby kolorowania pinów (`Cena / m²`, `Klaster AI`, `Anomalie DBSCAN`), kliknięcie granicy osiedla oraz popup oferty.
- Sprawdź kod i build w kontenerze `analityk_frontend`:

```powershell
docker exec analityk_frontend npm run lint
```

```powershell
docker exec analityk_frontend npm run build
```

29. **Tabela zgłoszeń zmian stawek czynszu w panelu admina (`#62`):**

Widok `/admin/zgloszenia-czynszu` pozwala administratorowi przeglądać zgłoszenia wyliczone z ofert, filtrować je (status, spółdzielnia, zakres dat `od–do`, widełki stawki, wyszukiwarka, sortowanie, paginacja) i zatwierdzać lub odrzucać nowe stawki z opcjonalnym komentarzem. Po zatwierdzeniu stawka `aktualny_czynsz_m2` w tabeli spółdzielni aktualizuje się od razu.

Widok i wykorzystywane endpointy:

- `http://localhost:5173/admin/zgloszenia-czynszu` — panel zgłoszeń zmian czynszu (PL / EN, oba motywy)
- `GET /api/zgloszenia-czynszu` — lista zgłoszeń z SFWP
- `POST /api/zgloszenia-czynszu/{id}/zatwierdz` — zatwierdzenie stawki i aktualizacja spółdzielni
- `POST /api/zgloszenia-czynszu/{id}/odrzuc` — odrzucenie zgłoszenia

Jak sprawdzić (w momencie tworzenia tego widoku ekran logowania `#55` nie był jeszcze gotowy, więc do testów w przeglądarce trzeba tymczasowo wkleić token admina):

- Pobierz token administratora w PowerShellu:

```powershell
(Invoke-RestMethod -Uri http://localhost:8000/api/auth/login -Method Post -ContentType "application/json" -Body '{"email":"admin@analityk.pl","password":"Admin123!"}').token
```

- Otwórz `http://localhost:5173`, naciśnij `F12` (zakładka **Console**), wpisz poniższą komendę ze swoim tokenem i odśwież stronę:

```javascript
localStorage.setItem('arn_token', 'WKLEJ_TOKEN_ADMINA')
```

- Wejdź na `http://localhost:5173/admin/zgloszenia-czynszu`, przetestuj filtry dat, statusu, wyszukiwarkę oraz decyzję **Zatwierdź / Odrzuć** na zgłoszeniu oczekującym (przyciski blokują wieloklik podczas wysyłki).

30. **Panel analityczny AI z wykresami (`#63`):**

Widok `/admin/analiza-ai` pokazuje wyniki regresji i klastrowania z aktualnego stanu bazy: kafle z metrykami, wykres słupkowy `MAE` i `RMSE` dla 3 modeli regresji, wykres punktowy **Metraż vs Cena** (220 ofert z podziałem na segmenty FCM i anomalie DBSCAN `-1`), porównanie algorytmów `FCM`, `K-Means` i `DBSCAN`, rozkład segmentów oraz listę anomalii z linkami do szczegółów ofert. Przycisk **Przelicz modele** odpala ponowne trenowanie we Flasku i blokuje ekran nakładką ładowania na czas operacji.

Widok i wykorzystywane endpointy:

- `http://localhost:5173/admin/analiza-ai` — panel analityczny administratora (wykresy automatycznie dopasowują kolory do motywu jasnego i ciemnego)
- `GET /api/admin/analiza/statystyki` — metryki modeli, rozkład klastrów i anomalie w bazie
- `POST /api/admin/analiza/przelicz` — ponowne przeliczenie modeli regresji i klastrowania oraz aktualizacja `klastr_id`

Jak sprawdzić:

- Użyj tego samego tokenu `arn_token` z kroku 29 (do czasu ukończenia `#55`) i otwórz `http://localhost:5173/admin/analiza-ai`.
- Sprawdź oba wykresy w motywie jasnym i ciemnym, tabelę porównawczą modeli, kliknięcie wybranej anomalii (przejście do `/oferty/:id`) oraz przycisk **Przelicz modele**.
- Sprawdź lint i build w kontenerze `analityk_frontend`:

```powershell
docker exec analityk_frontend npm run lint
```

```powershell
docker exec analityk_frontend npm run build
```

31. **Logowanie, rejestracja, 2FA (TOTP) i reset hasła w Reactcie (`#55`):**

Widoki autoryzacji w SPA obsługujące rejestrację użytkownika, dwuetapowe logowanie z 6-cyfrowym kodem Google Authenticator (HTTP `202` -> drugi krok 2FA) oraz odzyskiwanie hasła z formularzem generowania i ustawienia nowego hasła (`dev_token` w środowisku lokalnym). Wszystkie ekrany korzystają z wspólnych komponentów (`Card`, `Form`, `Input`, `ValidationErrors`), motywów jasnego/ciemnego oraz przełącznika języka PL/EN.

Widoki i trasy:

- `http://localhost:5173/logowanie` — formularz logowania i drugi krok weryfikacji 2FA (`POST /api/auth/login`)
- `http://localhost:5173/rejestracja` — formularz zakładania nowego konta (`POST /api/auth/register`)
- `http://localhost:5173/odzyskiwanie-hasla` — formularz żądania resetu hasła (`POST /api/auth/forgot-password`)
- `http://localhost:5173/reset-hasla` (oraz `/reset-password`) — formularz ustawienia nowego hasła (`POST /api/auth/reset-password`)

Jak sprawdzić:

- Otwórz `http://localhost:5173/logowanie`, zaloguj się np. kontem `admin@analityk.pl` / `Admin123!` albo `user@analityk.pl` / `User123!` i sprawdź przekierowanie oraz stan sesji w nagłówku.
- Jeśli konto ma włączone 2FA (TOTP), po poprawnym haśle otworzy się drugi krok logowania na 6-cyfrowy kod z Google Authenticator.
- Przetestuj rejestrację na `/rejestracja` oraz pełny przepływ resetu hasła na `/odzyskiwanie-hasla` -> `/reset-hasla`.
- Sprawdź lint i build w kontenerze `analityk_frontend`:

```powershell
docker exec analityk_frontend npm run lint
```

```powershell
docker exec analityk_frontend npm run build
```

32. **Profil użytkownika, edycja danych i konfiguracja 2FA z kodem QR (`#59`):**

Widok `/profil` umożliwia zalogowanemu użytkownikowi edycję danych konta (imię i nazwisko, e-mail, opcjonalna zmiana hasła z weryfikacją obecnego hasła przez `PUT /api/user`) oraz konfigurację Google Authenticator (TOTP 2FA). Po wygenerowaniu sekretu (`POST /api/auth/totp/setup`) interfejs rysuje lokalnie kod QR do zeskanowania telefonem, pozwala skopiować klucz ręczny i aktywuje 2FA po wpisaniu 6-cyfrowego kodu (`POST /api/auth/totp/enable`). Aktywne 2FA można również wyłączyć po potwierdzeniu bieżącym kodem z aplikacji (`POST /api/auth/totp/disable`).

Widok i wykorzystywane endpointy:

- `http://localhost:5173/profil` — profil użytkownika (wymaga zalogowania, obsługuje PL / EN i oba motywy)
- `GET /api/user`, `PUT/PATCH /api/user` — podgląd i aktualizacja danych konta (przy zmianie hasła pozostałe aktywne tokeny są unieważniane)
- `POST /api/auth/totp/setup`, `POST /api/auth/totp/enable`, `POST /api/auth/totp/disable` — konfiguracja TOTP

Jak sprawdzić:

- Zaloguj się na `/logowanie` (np. nowym kontem albo `user@analityk.pl` / `User123!`) i przejdź do zakładki **Profil**.
- Zmień imię/nazwisko lub hasło i sprawdź aktualizację sesji w nagłówku.
- Kliknij **Konfiguruj 2FA (generuj kod QR)**, zeskanuj kod QR w Google Authenticator, potwierdź pierwszym 6-cyfrowym kodem, wyloguj się i sprawdź drugi krok 2FA na `/logowanie`.
- Sprawdź testy backendowe, lint i build:

```powershell
docker exec analityk_laravel php artisan test --filter AuthApiTest
```

```powershell
docker exec analityk_frontend npm run lint
```

```powershell
docker exec analityk_frontend npm run build
```

33. **Moje ogłoszenia, formularz z mapą/zdjęciem/AI i sygnalizacja zmiany czynszu (`#57`, `#58`):**

Zalogowany użytkownik może dodawać, edytować, ukrywać i usuwać własne oferty z poziomu `/moje-ogloszenia`. Formularz obsługuje kliknięcie punktu na mapie Leaflet (z obrysami 15 osiedli), przesłanie zdjęcia JPG/PNG/WEBP do 2 MB albo linku `http/https` z podglądem w oryginalnych proporcjach, podpowiedź ceny z AI (`Sugeruj cenę AI`) oraz live porównanie `czynsz / metraż` ze stawką wybranej spółdzielni. Gdy różnica przekracza `0,05 zł/m²`, formularz pokazuje ostrzeżenie przed zapisem, a po zapisie wyświetla numer utworzonego zgłoszenia dla administratora.

Widoki i wykorzystywane endpointy:

- `http://localhost:5173/moje-ogloszenia` — lista własnych ogłoszeń (aktywne i ukryte), filtry i usuwanie z potwierdzeniem inline
- `http://localhost:5173/moje-ogloszenia/nowe` — dodawanie nowej oferty z mapą, zdjęciem, wyceną AI i kontrolą czynszu
- `http://localhost:5173/moje-ogloszenia/{id}/edytuj` — edycja istniejącej oferty właściciela lub administratora
- `POST /api/ogloszenia` — zapis nowej oferty (JSON lub `multipart/form-data` z plikiem)
- `PUT /api/ogloszenia/{id}` — aktualizacja oferty (przy nowym pliku wysyłane jako `POST` z `_method=PUT`)
- `DELETE /api/ogloszenia/{id}` — usunięcie oferty i lokalnego zdjęcia
- `DELETE /api/ogloszenia/{id}/obrazek` — usunięcie samego zdjęcia z oferty
- `POST /api/wycena` — podpowiedź sugerowanej ceny rynkowej z modelu AI

Jak sprawdzić:

- Zaloguj się jako `user@analityk.pl` / `User123!` na `/logowanie` i otwórz zakładkę **Moje ogłoszenia**.
- Kliknij **Dodaj ogłoszenie**, kliknij **Opublikuj ogłoszenie** na pustym formularzu i sprawdź błędy walidacji `422` (`noValidate`).
- Uzupełnij tytuł, wybierz osiedle, wpisz metraż i liczbę pokoi, kliknij punkt na mapie i uruchom **Sugeruj cenę AI**, a potem kliknij **Użyj tej ceny**.
- Wybierz spółdzielnię (np. `RSM`) i wpisz wyższy czynsz (np. `1200` dla `50 m²`). Sprawdź baner ostrzegający o zgłoszeniu zmiany stawki, a po zapisie sprawdź potwierdzenie z numerem zgłoszenia na `/moje-ogloszenia`.
- Usuń testową ofertę przyciskiem **Usuń** -> **Potwierdź usunięcie**.
- Na `/oferty/{id}` sprawdź, że właściciel i administrator widzą przyciski **Edytuj** oraz **Usuń**.

34. **Galeria wielu zdjęć, wyróżnienie oferty na mapie, zwijane filtry i nowa stopka** — w bazie dodano kolumnę JSON `galeria` (`OgloszeniaGaleriaSeeder`), dzięki czemu każde z `220` ogłoszeń ma `5` unikalnych zdjęć z puli Wikimedia Commons (`galeria_urls` w API). Nie zmieniano cech liczbowych ani liczby wierszy, więc modele AI nie wymagały ponownego trenowania.
    - Na `/oferty/{id}` działa galeria ze strzałkami, paskiem miniatur i pełnym ekranem (`ArrowLeft`/`ArrowRight`/`Escape` oraz swipe na telefonie).
    - Po kliknięciu **Pokaż osiedle na mapie** otwiera się `/mapa?osiedle_id=...&oferta_id=...`: mapa przybliża się do wybranego mieszkania i wyróżnia jego pinezkę pulsującym znacznikiem oraz paskiem podsumowania.
    - Zwijanie filtrów działa teraz w **jednej wspólnej karcie** (bez dublowania paska i licznika wyników) na `/oferty`, `/mapa` oraz `/admin/zgloszenia-czynszu`, domyślnie zwinięte.
    - Stopka ma układ 3-kolumnowy z linkami do nawigacji, konta i dokumentacji Swagger (`/api/documentation`).

Jak sprawdzić w przeglądarce:
- Otwórz `/oferty` — filtry startują zwinięte w jednej karcie (przycisk **Pokaż filtry**), a na kartach ofert widać licznik zdjęć (np. `5`).
- Wejdź w `/oferty/9`, przełączaj zdjęcia strzałkami lub miniaturami, otwórz pełny ekran i zamknij klawiszem `Escape`.
- Kliknij **Pokaż osiedle na mapie** — mapa przybliża się do oferty nr `9`, wyróżnia ją pulsującym znacznikiem, a filtry są zwinięte w jednej karcie nad mapą.

35. **Kontakt ze sprzedającym, odświeżony pasek nawigacji i aktualizacja OpenAPI** — do tabel `uzytkownicy` (`telefon`) i `ogloszenia` (`telefon_kontaktowy`) dodano opcjonalny numer telefonu. Numer można podać przy rejestracji, w profilu (`/profil`) albo przy dodawaniu i edycji ogłoszenia (z opcją zapisania go w profilu).
    - Lista `GET /api/ogloszenia` nie zwraca danych kontaktowych (`kontakt`, `email`, `telefon`).
    - Szczegóły `GET /api/ogloszenia/{id}` zwracają obiekt `kontakt` (`imie`, `telefon`, `email`).
    - Na `/oferty/{id}` obok opisu pojawiła się karta **Kontakt ze sprzedającym** z przyciskiem odsłaniania danych, linkiem `tel:`, kopiowaniem numeru i linkiem `mailto:`.
    - W górnym pasku nawigacji oddzielono sekcję publiczną od konta cienkim separatorem, a zamiast tekstu `Wyloguj (Imię)` jest pigułka profilu prowadząca do `/profil` i osobny przycisk wylogowania.
    - Zaktualizowano specyfikacje Swaggera: `laravel/public/openapi/kamil.yaml` (`telefon`) oraz `laravel/public/openapi/nikolas.yaml` (`galeria`, `galeria_urls`, `telefon_kontaktowy`, `zapisz_telefon_w_profilu`, `kontakt`).

Jak sprawdzić w przeglądarce:
- Wejdź na `/oferty/9`, w karcie **Kontakt ze sprzedającym** kliknij **Pokaż dane kontaktowe**, skopiuj numer i sprawdź link `mailto:`.
- Zaloguj się jako `user@analityk.pl` / `User123!` — w górnym pasku kliknij pigułkę z imieniem **Jan**, zmień numer telefonu w `/profil` i zapisz.
- Otwórz `/moje-ogloszenia/nowe` i sprawdź, że numer telefonu z profilu podstawia się automatycznie.
- Otwórz `http://localhost:8000/api/documentation` i sprawdź pola `telefon`, `kontakt` oraz `galeria_urls` w schematach `kamil.yaml` i `nikolas.yaml`.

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
