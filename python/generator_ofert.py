import csv
import json
import random
from pathlib import Path
from shapely.geometry import Point, shape


RANDOM_SEED = 42
STANDARD_COUNT = 206
ANOMALY_COUNT = 14

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
LARAVEL_DATA_DIR = BASE_DIR.parent / "laravel" / "database" / "seeders" / "data"

#cechy otoczenia i zabudowy przypisane do 12 osiedli Rzeszowa
OSIEDLA_KONTEKST = {
    "Śródmieście": ("centrum Rzeszowa, blisko Rynku, Galerii Rzeszów i przystanków MPK", (1970, 2024)),
    "Baranówka": ("spokojna część osiedla z pełną infrastrukturą, szkołami i szybkim wyjazdem na strefę Jasionka", (1975, 2018)),
    "Nowe Miasto": ("sąsiedztwo Politechniki Rzeszowskiej, bulwarów nad Wisłokiem i al. Powstańców Warszawy", (1978, 2023)),
    "Drabinianka": ("zielona okolica blisko terenów rekreacyjnych nad Wisłokiem oraz ścieżek rowerowych", (2005, 2025)),
    "Słocina": ("kameralna zabudowa z dużą ilością zieleni i dogodnym dojazdem do al. Armii Krajowej", (2008, 2025)),
    "Zalesie": ("ciche osiedle mieszkaniowe w pobliżu kampusu UR i wyjazdu ul. Sikorskiego", (2000, 2025)),
    "Pobitno": ("dogodna lokalizacja z szybkim dojazdem do centrum oraz trasy wylotowej na wschód", (1985, 2024)),
    "Projektant (Przybyszówka)": ("nowoczesne osiedle z pełnym zapleczem handlowo-usługowym i bliskością drogi S19", (2012, 2025)),
    "Staromieście": ("rozwijająca się północna część miasta z dobrą komunikacją i bliskością galerii", (1995, 2025)),
    "Kmity": ("zadbane osiedle w pobliżu ul. Krakowskiej, parków i punktów usługowych", (1976, 2016)),
    "1000-lecia": ("zielone, dobrze skomunikowane osiedle w niewielkiej odległości od ścisłego centrum", (1972, 2015)),
    "Staroniwa": ("dobrze skomunikowana zachodnia część miasta z szybkim wyjazdem na ul. Podkarpacką", (1980, 2024)),
    "Mieszka I": ("dobrze skomunikowane osiedle w rejonie al. Rejtana, Millenium Hall i ul. Lwowskiej", (1980, 2024)),
    "Paderewskiego": ("spokojne osiedle z wysokim udziałem zieleni przy ul. Paderewskiego i al. Sikorskiego", (1995, 2025)),
    "Dąbrowskiego": ("osiedle w pasie ul. Dąbrowskiego i Podkarpackiej, blisko centrum i Politechniki Rzeszowskiej", (1975, 2022)),
}

UKLADY_1_2 = [
    "salon z aneksem kuchennym i wyjściem na balkon",
    "oddzielna, widna kuchnia oraz ustawny pokój dzienny",
    "funkcjonalny rozkład bez pokoi przechodnich",
]
UKLADY_3_4 = [
    "przestronny salon z aneksem kuchennym, oddzielne sypialnie i łazienka z osobnym WC",
    "dwustronna ekspozycja wschód-zachód z osobną kuchnią i jadalnią",
    "przemyślany układ z dużą częścią dzienną oraz wydzieloną strefą sypialną",
]

STANDARDY_EKONOMICZNE = [
    "nadaje się do lekkiego odświeżenia i własnej aranżacji",
    "jest w dobrym stanie technicznym, idealny na start lub pod wynajem",
    "posiada funkcjonalny rozkład i niskie koszty utrzymania",
]
STANDARDY_STANDARDOWE = [
    "jest zadbany, w bardzo dobrym stanie technicznym i gotowy do wejścia",
    "jest po generalnym remoncie wraz z wymianą instalacji",
    "przeszedł świeże wykończenie i jest gotowy do zamieszkania",
]
STANDARDY_PREMIUM = [
    "jest wykończony pod klucz w wysokim standardzie architektonicznym",
    "oferuje podwyższony standard z zamontowaną klimatyzacją i zabudową stolarską",
    "wyróżnia się nowoczesnym wykończeniem oraz wysokim standardem budynku",
]

OSIEDLA_EKONOMICZNE = ["Baranówka", "Kmity", "1000-lecia", "Staroniwa", "Staromieście", "Pobitno", "Dąbrowskiego"]
OSIEDLA_PREMIUM = ["Śródmieście", "Drabinianka", "Nowe Miasto", "Słocina", "Zalesie", "Projektant (Przybyszówka)", "Mieszka I", "Paderewskiego"]
WAGI_OSIEDLI = {
    "Śródmieście": 1.5,
    "Baranówka": 1.6,
    "Nowe Miasto": 1.4,
    "Drabinianka": 1.3,
    "Słocina": 1.0,
    "Zalesie": 0.9,
    "Pobitno": 0.7,
    "Projektant (Przybyszówka)": 1.4,
    "Staromieście": 1.1,
    "Kmity": 0.6,
    "1000-lecia": 0.9,
    "Staroniwa": 0.6,
    "Mieszka I": 0.45,
    "Paderewskiego": 0.55,
    "Dąbrowskiego": 0.4,
}
PROFILE_SEGMENTOW = (["ekonomiczny"] * 58) + (["standardowy"] * 107) + (["premium"] * 41)

TYTULY_KAWALERKA = [
    "Kawalerka ({metraz} m2) – os. {osiedle}",
    "Ustawna kawalerka {metraz} m2, {osiedle}",
    "Mieszkanie 1-pokojowe {metraz} m2 na osiedlu {osiedle}",
    "Komfortowa kawalerka {metraz} m2, os. {osiedle}",
]

TYTULY_SZABLONY = [
    "{pokoje}-pokojowe mieszkanie, os. {osiedle}",
    "Ustawne {pokoje} pokoje ({metraz} m2) – {osiedle}",
    "Mieszkanie {metraz} m2 z balkonem na osiedlu {osiedle}",
    "Jasne {pokoje} pokoje w spokojnej części os. {osiedle}",
    "Komfortowy lokal {metraz} m2, {osiedle}",
]

ANOMALIA_OSIEDLA = ["Baranówka", "1000-lecia", "Kmity", "Staroniwa"]


def losuj_punkt_w_poligonie(polygon, rng: random.Random) -> tuple[float, float]:
    minx, miny, maxx, maxy = polygon.bounds
    for _ in range(1000):
        lon = rng.uniform(minx, maxx)
        lat = rng.uniform(miny, maxy)
        if polygon.contains(Point(lon, lat)):
            return round(lat, 6), round(lon, 6)
    centroid = polygon.centroid
    return round(centroid.y, 6), round(centroid.x, 6)


def dobierz_pokoje(metraz: float, rng: random.Random) -> int:
    if metraz < 34:
        return 1
    if metraz < 52:
        return rng.choices([2, 3], weights=[0.8, 0.2])[0]
    if metraz < 74:
        return rng.choices([2, 3, 4], weights=[0.15, 0.7, 0.15])[0]
    return rng.choices([3, 4], weights=[0.55, 0.45])[0]


def zbuduj_opis(os_nazwa, zarzadca_opis, metraz, pokoje, pietro, rok_budowy, spoldzielnia_none, segment, rng):
    otoczenie, _ = OSIEDLA_KONTEKST.get(os_nazwa, ("spokojna okolica z pełną infrastrukturą", (1980, 2024)))
    uklad = rng.choice(UKLADY_1_2 if pokoje <= 2 else UKLADY_3_4)
    if segment == "ekonomiczny":
        standard = rng.choice(STANDARDY_EKONOMICZNE)
    elif segment == "premium":
        standard = rng.choice(STANDARDY_PREMIUM)
    else:
        standard = rng.choice(STANDARDY_STANDARDOWE)

    if pietro == 0:
        strefa_zewn = rng.choice(["ogródek przydomowy", "taras z wyjściem na teren zielony"])
    elif rok_budowy >= 2010:
        strefa_zewn = rng.choice(["przestronny balkon", "duża loggia"])
    else:
        strefa_zewn = rng.choice(["balkon", "klasyczna loggia", "loggia z widokiem na zieleń"])

    parking = rng.choice([
        "miejsce w garażu podziemnym" if rok_budowy >= 2012 else "ogólnodostępny parking pod blokiem",
        "miejsce postojowe przypisane do lokalu" if rok_budowy >= 2005 else "przypisana piwnica lokatorska w cenie",
    ])
    winda = " W budynku znajduje się cichobieżna winda." if (rok_budowy >= 2014 or pietro >= 5) else ""
    forma = "rynek pierwotny / wspólnota mieszkaniowa" if spoldzielnia_none else f"zarządca: {zarzadca_opis}"

    return (
        f"Na sprzedaż mieszkanie o powierzchni {metraz} m2 ({pokoje} pok., piętro {pietro}, rok {rok_budowy}, {forma}). "
        f"Lokal {standard}, a jego atutem jest {uklad}. Do lokalu przynależy {strefa_zewn} oraz {parking}.{winda} "
        f"Lokalizacja na osiedlu {os_nazwa}: {otoczenie}."
    )


def generuj_oferty():
    rng = random.Random(RANDOM_SEED)

    with open(DATA_DIR / "rzeszow_osiedla.geojson", "r", encoding="utf-8") as f:
        geojson_data = json.load(f)

    with open(DATA_DIR / "spoldzielnie.json", "r", encoding="utf-8") as f:
        spoldzielnie_data = json.load(f)

    with open(DATA_DIR / "wikimedia_urls.json", "r", encoding="utf-8") as f:
        wikimedia_items = json.load(f)

    image_pool = [item["url"] for item in wikimedia_items]
    rng.shuffle(image_pool)
    if not image_pool:
        raise ValueError("Pusta pula zdjec Wikimedia w wikimedia_urls.json")

    osiedle_spoldzielnie = {}
    for sp in spoldzielnie_data:
        for os_nazwa in sp["osiedla"]:
            osiedle_spoldzielnie.setdefault(os_nazwa, []).append(sp)

    osiedla_info = []
    for feat in geojson_data["features"]:
        props = feat["properties"]
        polygon = shape(feat["geometry"])
        if not polygon.is_valid:
            raise ValueError(f"Nieprawidłowa geometria dla osiedla {props['nazwa']}")
        osiedla_info.append({
            "nazwa": props["nazwa"],
            "srednia_cena_m2": float(props["srednia_cena_m2"]),
            "polygon": polygon,
        })

    osiedla_by_name = {o["nazwa"]: o for o in osiedla_info}
    profile = list(PROFILE_SEGMENTOW)
    rng.shuffle(profile)

    oferty = []
    img_idx = 0

    for segment in profile:
        wszystkie_nazwy = [o["nazwa"] for o in osiedla_info]
        wagi_wszystkie = [WAGI_OSIEDLI.get(n, 1.0) for n in wszystkie_nazwy]
        if segment == "ekonomiczny":
            if rng.random() < 0.75:
                os_nazwa = rng.choices(OSIEDLA_EKONOMICZNE, weights=[WAGI_OSIEDLI.get(n, 1.0) for n in OSIEDLA_EKONOMICZNE])[0]
            else:
                os_nazwa = rng.choices(wszystkie_nazwy, weights=wagi_wszystkie)[0]
            osiedle = osiedla_by_name[os_nazwa]
            _, (rok_min, rok_max) = OSIEDLA_KONTEKST.get(os_nazwa, ("", (1978, 2024)))
            metraz = round(rng.uniform(26.0, 46.0), 2)
            pokoje = 1 if metraz < 35.0 else 2
            gorny_rok = max(rok_min, min(rok_max, 2004))
            rok_budowy = rng.randint(rok_min, gorny_rok)
            mnoznik_standardu = rng.uniform(0.84, 0.94)
        elif segment == "premium":
            if rng.random() < 0.80:
                os_nazwa = rng.choices(OSIEDLA_PREMIUM, weights=[WAGI_OSIEDLI.get(n, 1.0) for n in OSIEDLA_PREMIUM])[0]
            else:
                os_nazwa = rng.choices(wszystkie_nazwy, weights=wagi_wszystkie)[0]
            osiedle = osiedla_by_name[os_nazwa]
            _, (rok_min, rok_max) = OSIEDLA_KONTEKST.get(os_nazwa, ("", (1978, 2024)))
            metraz = round(rng.uniform(73.0, 102.0), 2)
            pokoje = rng.choices([3, 4], weights=[0.4, 0.6])[0]
            dolny_rok = min(rok_max, max(rok_min, 2015))
            rok_budowy = rng.randint(dolny_rok, rok_max)
            mnoznik_standardu = rng.uniform(1.14, 1.30)
        else:
            os_nazwa = rng.choices(wszystkie_nazwy, weights=wagi_wszystkie)[0]
            osiedle = osiedla_by_name[os_nazwa]
            _, (rok_min, rok_max) = OSIEDLA_KONTEKST.get(os_nazwa, ("", (1978, 2024)))
            metraz = round(rng.uniform(47.0, 72.0), 2)
            pokoje = rng.choices([2, 3], weights=[0.45, 0.55])[0]
            dolny_rok = min(rok_max, max(rok_min, 1990))
            rok_budowy = rng.randint(dolny_rok, rok_max)
            mnoznik_standardu = rng.uniform(0.98, 1.09)

        #oferty bez spoldzielni (wspolnota / rynek pierwotny)
        spoldzielnia = None if rng.random() < 0.17 else rng.choice(osiedle_spoldzielnie[os_nazwa])
        pietro = rng.randint(0, 10)
        szum = rng.gauss(1.0, 0.03)

        cena_m2 = osiedle["srednia_cena_m2"] * mnoznik_standardu * szum
        cena = round(cena_m2 * metraz, 2)

        lat, lon = losuj_punkt_w_poligonie(osiedle["polygon"], rng)
        if spoldzielnia is not None:
            czynsz = round(spoldzielnia["aktualny_czynsz_m2"] * metraz * rng.uniform(0.95, 1.15), 2)
            zarzadca_opis = spoldzielnia["skrot"]
            spoldzielnia_skrot = spoldzielnia["skrot"]
        else:
            czynsz = round(metraz * rng.uniform(7.5, 11.5), 2)
            zarzadca_opis = "wspólnota / rynek pierwotny"
            spoldzielnia_skrot = None

        szablony_tytulu = TYTULY_KAWALERKA if pokoje == 1 else TYTULY_SZABLONY
        tytul = rng.choice(szablony_tytulu).format(
            pokoje=pokoje,
            osiedle=os_nazwa,
            metraz=int(round(metraz)),
        )
        opis = zbuduj_opis(
            os_nazwa, zarzadca_opis, metraz, pokoje, pietro, rok_budowy, spoldzielnia is None, segment, rng
        )

        oferty.append({
            "tytul": tytul,
            "opis": opis,
            "osiedle": os_nazwa,
            "spoldzielnia": spoldzielnia_skrot,
            "cena": cena,
            "sugerowana_cena_ai": None,
            "metraz": metraz,
            "liczba_pokoi": pokoje,
            "czynsz": czynsz,
            "pietro": pietro,
            "rok_budowy": rok_budowy,
            "lat": lat,
            "lon": lon,
            "klastr_id": None,
            "obrazek": image_pool[img_idx % len(image_pool)],
        })
        img_idx += 1

    for j in range(ANOMALY_COUNT):
        os_nazwa = ANOMALIA_OSIEDLA[j % len(ANOMALIA_OSIEDLA)]
        osiedle = osiedla_by_name[os_nazwa]
        spoldzielnia = rng.choice(osiedle_spoldzielnie[os_nazwa])

        metraz = round(rng.uniform(44.0, 82.0), 2)
        pokoje = dobierz_pokoje(metraz, rng)
        pietro = rng.randint(1, 4)
        rok_budowy = rng.randint(1974, 1986)

        mnoznik_anomalii = rng.uniform(2.5, 3.6)
        cena = round(osiedle["srednia_cena_m2"] * metraz * mnoznik_anomalii, 2)
        lat, lon = losuj_punkt_w_poligonie(osiedle["polygon"], rng)
        czynsz = round(spoldzielnia["aktualny_czynsz_m2"] * metraz * 1.4, 2)

        otoczenie, _ = OSIEDLA_KONTEKST[os_nazwa]
        oferty.append({
            "tytul": f"Apartament premium po architekcie ({int(round(metraz))} m2) – {os_nazwa}",
            "opis": (
                f"Nietypowa oferta o znacznie podwyższonej cenie za m2 na osiedlu {os_nazwa} ({spoldzielnia['skrot']}). "
                f"Lokal z {rok_budowy} r. po pełnej przebudowie według projektu wnętrz, klimatyzacja, dębowy parkiet "
                f"oraz prywatny taras widokowy. Położenie: {otoczenie}."
            ),
            "osiedle": os_nazwa,
            "spoldzielnia": spoldzielnia["skrot"],
            "cena": cena,
            "sugerowana_cena_ai": None,
            "metraz": metraz,
            "liczba_pokoi": pokoje,
            "czynsz": czynsz,
            "pietro": pietro,
            "rok_budowy": rok_budowy,
            "lat": lat,
            "lon": lon,
            "klastr_id": None,
            "obrazek": image_pool[img_idx % len(image_pool)],
        })
        img_idx += 1

    rng.shuffle(oferty)

    #sprawdzenie spojnosci wygenerowanych ofert przed zapisem
    expected_total = STANDARD_COUNT + ANOMALY_COUNT
    assert len(oferty) == expected_total, "Nieprawidlowa liczba wygenerowanych ofert"
    assert len({o["obrazek"] for o in oferty}) == min(expected_total, len(image_pool)), "Niepoprawna liczba unikalnych zdjec"

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    json_path = DATA_DIR / "ogloszenia_rzeszow.json"
    csv_path = DATA_DIR / "ogloszenia_rzeszow.csv"

    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(oferty, f, ensure_ascii=False, indent=2)

    fieldnames = list(oferty[0].keys())
    with open(csv_path, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(oferty)

    if LARAVEL_DATA_DIR.parent.exists():
        LARAVEL_DATA_DIR.mkdir(parents=True, exist_ok=True)
        for src_name in ["rzeszow_osiedla.geojson", "spoldzielnie.json", "ogloszenia_rzeszow.json"]:
            (LARAVEL_DATA_DIR / src_name).write_text(
                (DATA_DIR / src_name).read_text(encoding="utf-8"),
                encoding="utf-8",
            )

    print(f"Wygenerowano {len(oferty)} ofert ({STANDARD_COUNT} standardowych + {ANOMALY_COUNT} anomalii).")
    print(f"Zapisano do: {json_path} oraz {csv_path}")


if __name__ == "__main__":
    generuj_oferty()
