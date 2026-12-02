import csv
import json
import random
from pathlib import Path
from shapely.geometry import Point, shape


RANDOM_SEED = 42
STANDARD_COUNT = 740
ANOMALY_COUNT = 13

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
LARAVEL_DATA_DIR = BASE_DIR.parent / "laravel" / "database" / "seeders" / "data"

TYTULY_SZABLONY = [
    "Mieszkanie {pokoje}-pokojowe, os. {osiedle}",
    "Przestronne {pokoje} pokoje - {osiedle}",
    "Komfortowe mieszkanie {metraz} m2 na osiedlu {osiedle}",
    "Mieszkanie z balkonem, {osiedle}, {metraz} m2",
    "Słoneczne {pokoje} pokoje blisko centrum - {osiedle}",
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


def generuj_oferty():
    rng = random.Random(RANDOM_SEED)

    with open(DATA_DIR / "rzeszow_osiedla.geojson", "r", encoding="utf-8") as f:
        geojson_data = json.load(f)

    with open(DATA_DIR / "spoldzielnie.json", "r", encoding="utf-8") as f:
        spoldzielnie_data = json.load(f)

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

    oferty = []

    for i in range(STANDARD_COUNT):
        osiedle = rng.choice(osiedla_info)
        #15% ofert bez spoldzielni (wspolnota mieszkaniowa / rynek pierwotny)
        spoldzielnia = None if rng.random() < 0.15 else rng.choice(osiedle_spoldzielnie[osiedle["nazwa"]])

        metraz = round(rng.uniform(26.0, 98.0), 2)
        pokoje = dobierz_pokoje(metraz, rng)
        pietro = rng.randint(0, 10)
        rok_budowy = rng.randint(1975, 2025)

        korekta_roku = 1.0 + max(-0.08, min(0.12, (rok_budowy - 2005) * 0.004))
        korekta_metrazu = 1.04 if metraz < 40 else (0.96 if metraz > 75 else 1.0)
        szum = rng.gauss(1.0, 0.055)

        cena_m2 = osiedle["srednia_cena_m2"] * korekta_roku * korekta_metrazu * szum
        cena = round(cena_m2 * metraz, 2)

        lat, lon = losuj_punkt_w_poligonie(osiedle["polygon"], rng)
        if spoldzielnia is not None:
            czynsz = round(spoldzielnia["aktualny_czynsz_m2"] * metraz * rng.uniform(0.95, 1.15), 2)
            zarzadca_opis = spoldzielnia["skrot"]
            spoldzielnia_skrot = spoldzielnia["skrot"]
        else:
            czynsz = round(metraz * rng.uniform(7.5, 11.5), 2)
            zarzadca_opis = "rynek pierwotny / wspólnota"
            spoldzielnia_skrot = None

        tytul = rng.choice(TYTULY_SZABLONY).format(
            pokoje=pokoje,
            osiedle=osiedle["nazwa"],
            metraz=int(round(metraz)),
        )
        opis = (
            f"Mieszkanie na osiedlu {osiedle['nazwa']} ({zarzadca_opis}), "
            f"powierzchnia {metraz} m2, {pokoje} pokoje, piętro {pietro}, "
            f"rok budowy {rok_budowy}."
        )

        oferty.append({
            "tytul": tytul,
            "opis": opis,
            "osiedle": osiedle["nazwa"],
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
            "obrazek": f"https://picsum.photos/seed/rzeszow_{i + 1}/800/600",
        })

    osiedla_by_name = {o["nazwa"]: o for o in osiedla_info}
    for j in range(ANOMALY_COUNT):
        os_nazwa = ANOMALIA_OSIEDLA[j % len(ANOMALIA_OSIEDLA)]
        osiedle = osiedla_by_name[os_nazwa]
        spoldzielnia = rng.choice(osiedle_spoldzielnie[os_nazwa])

        metraz = round(rng.uniform(42.0, 78.0), 2)
        pokoje = dobierz_pokoje(metraz, rng)
        pietro = rng.randint(1, 4)
        rok_budowy = rng.randint(1974, 1986)

        mnoznik_anomalii = rng.uniform(2.5, 3.6)
        cena = round(osiedle["srednia_cena_m2"] * metraz * mnoznik_anomalii, 2)
        lat, lon = losuj_punkt_w_poligonie(osiedle["polygon"], rng)
        czynsz = round(spoldzielnia["aktualny_czynsz_m2"] * metraz * 1.4, 2)

        oferty.append({
            "tytul": f"Luksusowy apartament w bloku z wielkiej płyty - {os_nazwa}",
            "opis": (
                f"Wyjątkowa oferta premium na osiedlu {os_nazwa} ({spoldzielnia['skrot']}), "
                f"budynek z {rok_budowy} r., pełne wyposażenie."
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
            "obrazek": f"https://picsum.photos/seed/rzeszow_anom_{j + 1}/800/600",
        })

    rng.shuffle(oferty)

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
