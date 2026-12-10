"""Klasteryzacja K-Means (k=3 segmenty cenowe), Silhouette Score i eksperyment standaryzacji."""
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.impute import SimpleImputer
from sklearn.metrics import silhouette_score

from preprocessing import (
    CECHY_KLASTROWANIA,
    RANDOM_STATE,
    przygotuj_dataframe,
    przygotuj_macierz_klastrowania,
    wczytaj_oferty_z_bazy,
    wczytaj_oferty_z_json,
)
from walidacja import waliduj_oferte_do_klastrowania

MODELS_DIR = Path(__file__).resolve().parent / "models"
DEFAULT_KMEANS_MODEL_PATH = MODELS_DIR / "kmeans_model.joblib"
DEFAULT_N_CLUSTERS = 3
DEFAULT_N_INIT = 10

NAZWY_SEGMENTOW = {
    0: "Ekonomiczny",
    1: "Standardowy",
    2: "Premium",
}


def _nazwa_segmentu(klastr_id: int, n_clusters: int = DEFAULT_N_CLUSTERS) -> str:
    """Zwraca czytelna nazwe segmentu dla numeru klastra."""
    if n_clusters == 3 and klastr_id in NAZWY_SEGMENTOW:
        return NAZWY_SEGMENTOW[klastr_id]
    return f"Segment {klastr_id}"


def _wczytaj_surowe_oferty(
    dane: pd.DataFrame | list[dict[str, Any]] | None,
    database_url: str | None,
    zrodlo_danych: str | None,
) -> tuple[pd.DataFrame | list[dict[str, Any]], str]:
    if dane is not None:
        return dane, zrodlo_danych or "payload"
    try:
        return wczytaj_oferty_z_bazy(database_url=database_url), "postgresql"
    except Exception:
        return wczytaj_oferty_z_json(), "json"


def _odtworz_centroidy_oryginalne(centers: np.ndarray, scaler: Any | None) -> np.ndarray:
    """Przelicza centroidy ze skali StandardScaler z powrotem na oryginalne jednostki."""
    if scaler is None:
        return centers.copy()
    skaler_std = scaler.named_steps["scaler"] if hasattr(scaler, "named_steps") else scaler
    return skaler_std.inverse_transform(centers)


def uruchom_kmeans(
    macierz: np.ndarray,
    scaler: Any | None = None,
    n_clusters: int = DEFAULT_N_CLUSTERS,
    n_init: int = DEFAULT_N_INIT,
    random_state: int = RANDOM_STATE,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, float, float | None]:
    """Uruchamia K-Means i sortuje klastry rosnaco po sredniej cenie centroidu."""
    if isinstance(n_clusters, bool) or int(n_clusters) < 2 or float(n_clusters) != int(n_clusters):
        raise ValueError("Liczba klastrow n_clusters musi byc liczba calkowita co najmniej 2.")
    if len(macierz) < int(n_clusters):
        raise ValueError("Liczba obserwacji jest mniejsza od liczby klastrow n_clusters.")

    model = KMeans(
        n_clusters=int(n_clusters),
        init="k-means++",
        n_init=int(n_init),
        random_state=int(random_state),
    )
    surowe_labels = model.fit_predict(macierz)
    centers_orig = _odtworz_centroidy_oryginalne(model.cluster_centers_, scaler)

    idx_ceny = CECHY_KLASTROWANIA.index("cena")
    kolejnosc = np.argsort(centers_orig[:, idx_ceny])

    centers_sorted = model.cluster_centers_[kolejnosc]
    centers_orig_sorted = centers_orig[kolejnosc]

    mapa = {int(stary): int(nowy) for nowy, stary in enumerate(kolejnosc)}
    labels_sorted = np.array([mapa[int(lbl)] for lbl in surowe_labels], dtype=int)

    silhouette = None
    unikalne = {int(x) for x in labels_sorted}
    if 1 < len(unikalne) < len(labels_sorted):
        silhouette = round(float(silhouette_score(macierz, labels_sorted, metric="euclidean")), 4)

    return centers_sorted, centers_orig_sorted, labels_sorted, round(float(model.inertia_), 4), silhouette


def _zbuduj_segmenty(
    df_clean: pd.DataFrame,
    labels: np.ndarray,
    centers_orig: np.ndarray,
    n_clusters: int,
) -> list[dict[str, Any]]:
    """Buduje podsumowanie segmentow cenowych z centroidami i liczebnoscia."""
    segmenty = []
    for k in range(n_clusters):
        c_metraz, c_cena, c_pokoje, c_czynsz, c_cena_m2 = centers_orig[k]
        segmenty.append({
            "klastr_id": k,
            "nazwa": _nazwa_segmentu(k, n_clusters),
            "liczba_ofert": int((labels == k).sum()),
            "centroid": {
                "metraz": round(float(c_metraz), 2),
                "cena": round(float(c_cena), 2),
                "liczba_pokoi": round(float(c_pokoje), 2),
                "czynsz": round(float(c_czynsz), 2),
                "cena_m2": round(float(c_cena_m2), 2),
            },
        })
    return segmenty


def _zbuduj_rekord_kmeans(
    wiersz: pd.Series,
    wektor_scaled: np.ndarray,
    centers_sorted: np.ndarray,
    klastr_id: int,
    n_clusters: int,
) -> dict[str, Any]:
    odleglosc = float(np.linalg.norm(centers_sorted[klastr_id] - wektor_scaled))
    rekord: dict[str, Any] = {
        "osiedle": str(wiersz["osiedle"]) if "osiedle" in wiersz else None,
        "cena": round(float(wiersz["cena"]), 2),
        "metraz": round(float(wiersz["metraz"]), 2),
        "liczba_pokoi": int(wiersz["liczba_pokoi"]),
        "cena_m2": round(float(wiersz["cena_m2"]), 2),
        "klastr_id": int(klastr_id),
        "nazwa_klastra": _nazwa_segmentu(int(klastr_id), n_clusters),
        "odleglosc_do_centroidu": round(odleglosc, 4),
    }
    if "id" in wiersz and pd.notna(wiersz["id"]):
        rekord["id"] = int(wiersz["id"])
    return rekord


def trenuj_i_zapisz_kmeans(
    dane: pd.DataFrame | list[dict[str, Any]] | None = None,
    n_clusters: int = DEFAULT_N_CLUSTERS,
    n_init: int = DEFAULT_N_INIT,
    model_path: Path | str = DEFAULT_KMEANS_MODEL_PATH,
    database_url: str | None = None,
    zrodlo_danych: str | None = None,
) -> dict[str, Any]:
    """Trenuje K-Means na standaryzowanych cechach, wylicza Silhouette Score i zapisuje .joblib."""
    surowe, zrodlo = _wczytaj_surowe_oferty(dane, database_url=database_url, zrodlo_danych=zrodlo_danych)
    x_scaled, scaler, df_clean = przygotuj_macierz_klastrowania(surowe)
    if len(df_clean) < max(int(n_clusters) + 2, 5):
        raise ValueError("Za malo poprawnych ofert do uruchomienia klastrowania K-Means.")

    centers_sorted, centers_orig_sorted, labels, inertia, silhouette = uruchom_kmeans(
        macierz=x_scaled,
        scaler=scaler,
        n_clusters=n_clusters,
        n_init=n_init,
    )

    segmenty = _zbuduj_segmenty(df_clean, labels, centers_orig_sorted, int(n_clusters))
    przypisania = [
        _zbuduj_rekord_kmeans(
            df_clean.iloc[idx],
            x_scaled[idx],
            centers_sorted,
            int(labels[idx]),
            int(n_clusters),
        )
        for idx in range(len(df_clean))
    ]

    artefakt = {
        "algorithm": "KMeans",
        "centers_scaled": centers_sorted,
        "centers_original": centers_orig_sorted,
        "scaler": scaler,
        "n_clusters": int(n_clusters),
        "n_init": int(n_init),
        "inertia": inertia,
        "silhouette_score": silhouette,
        "cechy": list(CECHY_KLASTROWANIA),
        "nazwy_segmentow": {k: _nazwa_segmentu(k, int(n_clusters)) for k in range(int(n_clusters))},
        "segmenty": segmenty,
        "liczba_ofert": int(len(df_clean)),
        "zrodlo_danych": zrodlo,
    }

    target_path = Path(model_path)
    target_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artefakt, target_path)

    return {**artefakt, "przypisania": przypisania}


def zaladuj_lub_trenuj_kmeans(
    model_path: Path | str = DEFAULT_KMEANS_MODEL_PATH,
    wymus_trening: bool = False,
) -> dict[str, Any]:
    """Wczytuje model K-Means z pliku .joblib lub trenuje go przy pierwszym wywolaniu."""
    target_path = Path(model_path)
    if not wymus_trening and target_path.exists():
        return joblib.load(target_path)
    return trenuj_i_zapisz_kmeans(model_path=target_path)


def przypisz_klaster_kmeans(
    payload: dict[str, Any],
    artefakt: dict[str, Any] | None = None,
    model_path: Path | str = DEFAULT_KMEANS_MODEL_PATH,
) -> dict[str, Any]:
    """Przypisuje pojedyncze mieszkanie do najblizszego centroidu K-Means."""
    model_data = artefakt if artefakt is not None else zaladuj_lub_trenuj_kmeans(model_path=model_path)
    dane_wejsciowe = waliduj_oferte_do_klastrowania(payload)

    df_input = pd.DataFrame([dane_wejsciowe])[["metraz", "cena", "liczba_pokoi", "czynsz"]]
    x_new, _, _ = przygotuj_macierz_klastrowania(df_input, scaler=model_data["scaler"])

    centers_scaled = model_data["centers_scaled"]
    odleglosci = np.linalg.norm(centers_scaled - x_new[0], axis=1)
    klastr_id = int(np.argmin(odleglosc_arr := odleglosci))
    n_clusters = int(model_data["n_clusters"])

    return {
        "algorithm": "KMeans",
        "klastr_id": klastr_id,
        "nazwa_klastra": _nazwa_segmentu(klastr_id, n_clusters),
        "odleglosc_do_centroidu": round(float(odleglosc_arr[klastr_id]), 4),
        "odleglosci_do_centroidow": {
            _nazwa_segmentu(k, n_clusters): round(float(odleglosc_arr[k]), 4)
            for k in range(n_clusters)
        },
        "cena_m2": round(dane_wejsciowe["cena"] / dane_wejsciowe["metraz"], 2),
        "dane_wejsciowe": dane_wejsciowe,
    }


def eksperyment_liczby_klastrow_k(
    dane: pd.DataFrame | list[dict[str, Any]] | None = None,
    wartosci_k: tuple[int, ...] = (2, 3, 4, 5, 6),
    database_url: str | None = None,
) -> list[dict[str, Any]]:
    """Testuje K-Means dla roznych wartosci k i porownuje Silhouette Score oraz inercje."""
    surowe, _ = _wczytaj_surowe_oferty(dane, database_url=database_url, zrodlo_danych=None)
    x_scaled, scaler, _ = przygotuj_macierz_klastrowania(surowe)

    wyniki = []
    for k_val in wartosci_k:
        if int(k_val) < 2 or int(k_val) >= len(x_scaled):
            continue
        _, _, labels, inertia, silhouette = uruchom_kmeans(
            macierz=x_scaled,
            scaler=scaler,
            n_clusters=int(k_val),
        )
        liczebnosci = {
            str(c): int((labels == c).sum())
            for c in range(int(k_val))
        }
        wyniki.append({
            "k": int(k_val),
            "silhouette_score": silhouette,
            "inertia": inertia,
            "liczebnosci": liczebnosci,
        })
    return wyniki


def porownaj_przed_i_po_standaryzacji(
    dane: pd.DataFrame | list[dict[str, Any]] | None = None,
    n_clusters: int = DEFAULT_N_CLUSTERS,
    database_url: str | None = None,
) -> dict[str, Any]:
    """Porownuje grupowanie K-Means przed standaryzacja (surowe skale) i po StandardScaler."""
    surowe, zrodlo = _wczytaj_surowe_oferty(dane, database_url=database_url, zrodlo_danych=None)
    df_clean = przygotuj_dataframe(surowe)
    if len(df_clean) < max(int(n_clusters) + 2, 5):
        raise ValueError("Za malo poprawnych ofert do porownania standaryzacji.")

    imputer = SimpleImputer(strategy="median")
    x_raw = imputer.fit_transform(df_clean[CECHY_KLASTROWANIA].copy())
    x_scaled, scaler, _ = przygotuj_macierz_klastrowania(df_clean)

    _, centers_raw, labels_raw, inertia_raw, silhouette_raw_space = uruchom_kmeans(
        macierz=x_raw,
        scaler=None,
        n_clusters=int(n_clusters),
    )
    silhouette_raw_on_scaled = round(
        float(silhouette_score(x_scaled, labels_raw, metric="euclidean")),
        4,
    )

    _, centers_scaled_orig, labels_scaled, inertia_scaled, silhouette_scaled = uruchom_kmeans(
        macierz=x_scaled,
        scaler=scaler,
        n_clusters=int(n_clusters),
    )

    liczba_zmian = int((labels_raw != labels_scaled).sum())
    odsetek_zmian = round(liczba_zmian * 100.0 / len(df_clean), 2)

    return {
        "zrodlo_danych": zrodlo,
        "liczba_ofert": int(len(df_clean)),
        "n_clusters": int(n_clusters),
        "przed_standaryzacja": {
            "silhouette_w_przestrzeni_surowej": silhouette_raw_space,
            "silhouette_w_przestrzeni_cech": silhouette_raw_on_scaled,
            "inertia": inertia_raw,
            "segmenty": _zbuduj_segmenty(df_clean, labels_raw, centers_raw, int(n_clusters)),
        },
        "po_standaryzacji": {
            "silhouette_w_przestrzeni_cech": silhouette_scaled,
            "inertia": inertia_scaled,
            "segmenty": _zbuduj_segmenty(df_clean, labels_scaled, centers_scaled_orig, int(n_clusters)),
        },
        "liczba_zmienionych_ofert": liczba_zmian,
        "odsetek_zmian_klastra_proc": odsetek_zmian,
    }


if __name__ == "__main__":
    wynik = trenuj_i_zapisz_kmeans()
    print(
        f"Algorytm: {wynik['algorithm']} | Zrodlo: {wynik['zrodlo_danych']} | "
        f"Oferty: {wynik['liczba_ofert']} | k={wynik['n_clusters']} | "
        f"Silhouette: {wynik['silhouette_score']} | Inertia: {wynik['inertia']}"
    )
    for seg in wynik["segmenty"]:
        c = seg["centroid"]
        print(
            f"  [{seg['klastr_id']}] {seg['nazwa']} ({seg['liczba_ofert']} szt.): "
            f"metraz={c['metraz']} m2, cena={c['cena']:.0f} PLN ({c['cena_m2']:.0f} PLN/m2), "
            f"pokoje={c['liczba_pokoi']}, czynsz={c['czynsz']:.0f} PLN"
        )

    print("Eksperyment liczby klastrow k:")
    for wiersz in eksperyment_liczby_klastrow_k():
        print(
            f"  k={wiersz['k']} -> silhouette={wiersz['silhouette_score']}, "
            f"inertia={wiersz['inertia']}, liczebnosci={wiersz['liczebnosci']}"
        )

    por = porownaj_przed_i_po_standaryzacji()
    print(
        "Porownanie przed i po standaryzacji:\n"
        f"  Przed (surowe cechy): silhouette(surowe)={por['przed_standaryzacja']['silhouette_w_przestrzeni_surowej']}, "
        f"silhouette(standaryzowane)={por['przed_standaryzacja']['silhouette_w_przestrzeni_cech']}\n"
        f"  Po (StandardScaler):  silhouette(standaryzowane)={por['po_standaryzacji']['silhouette_w_przestrzeni_cech']}\n"
        f"  Zmiana przypisania klastra: {por['liczba_zmienionych_ofert']}/{por['liczba_ofert']} "
        f"({por['odsetek_zmian_klastra_proc']}%)"
    )
