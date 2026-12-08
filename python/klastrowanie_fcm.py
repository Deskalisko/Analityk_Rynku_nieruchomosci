"""Klasteryzacja rozmyta Fuzzy C-Means (FCM) dla segmentacji ofert nieruchomosci."""
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import skfuzzy as fuzz
from sklearn.metrics import silhouette_score

from preprocessing import (
    CECHY_KLASTROWANIA,
    RANDOM_STATE,
    przygotuj_macierz_klastrowania,
    wczytaj_oferty_z_bazy,
    wczytaj_oferty_z_json,
)
from walidacja import waliduj_oferte_do_klastrowania

MODELS_DIR = Path(__file__).resolve().parent / "models"
DEFAULT_FCM_MODEL_PATH = MODELS_DIR / "fcm_model.joblib"
DEFAULT_N_CLUSTERS = 3
DEFAULT_FUZZINESS_M = 2.0
DEFAULT_ERROR = 0.005
DEFAULT_MAXITER = 1000
PROG_GRANICZNY = 0.65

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


def waliduj_dane_klastrowania(payload: dict[str, Any]) -> dict[str, Any]:
    """Waliduje i normalizuje parametry oferty pod przypisanie do klastra FCM."""
    return waliduj_oferte_do_klastrowania(payload)


def _uruchom_cmeans(
    x_scaled: np.ndarray,
    scaler: Any,
    n_clusters: int,
    m: float,
    error: float,
    maxiter: int,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray, float, float | None]:
    """Uruchamia skfuzzy.cmeans i sortuje klastry rosnaco po sredniej cenie centroidu."""
    #skfuzzy bierze macierz transponowana
    cntr, u, _, _, _, _, fpc = fuzz.cluster.cmeans(
        x_scaled.T,
        c=n_clusters,
        m=m,
        error=error,
        maxiter=maxiter,
        seed=RANDOM_STATE,
    )

    #powrot ze skali StandardScaler do oryginalnych jednostek
    skaler_std = scaler.named_steps["scaler"] if hasattr(scaler, "named_steps") else scaler
    cntr_orig = skaler_std.inverse_transform(cntr)

    #sortowanie klastrow po cenie
    idx_ceny = CECHY_KLASTROWANIA.index("cena")
    kolejnosc = np.argsort(cntr_orig[:, idx_ceny])

    cntr_sorted = cntr[kolejnosc]
    cntr_orig_sorted = cntr_orig[kolejnosc]
    u_sorted = u[kolejnosc, :]
    labels = np.argmax(u_sorted, axis=0)

    silhouette = None
    unikalne = set(int(x) for x in labels)
    if 1 < len(unikalne) < len(labels):
        silhouette = float(silhouette_score(x_scaled, labels))

    return cntr_sorted, cntr_orig_sorted, u_sorted, labels, kolejnosc, float(fpc), silhouette


def _zbuduj_rekord_przypisania(
    wiersz: pd.Series,
    wektor_u: np.ndarray,
    n_clusters: int,
) -> dict[str, Any]:
    """Buduje slownik przypisania oferty do klastrów wraz z wektorem przynaleznosci FCM."""
    klastr_id = int(np.argmax(wektor_u))
    pewnosc = float(wektor_u[klastr_id])
    przynaleznosci = [round(float(v), 4) for v in wektor_u]
    przynaleznosci_proc = {
        _nazwa_segmentu(k, n_clusters): round(float(wektor_u[k]) * 100.0, 2)
        for k in range(n_clusters)
    }

    rekord: dict[str, Any] = {
        "osiedle": str(wiersz["osiedle"]) if "osiedle" in wiersz else None,
        "cena": round(float(wiersz["cena"]), 2),
        "metraz": round(float(wiersz["metraz"]), 2),
        "klastr_id": klastr_id,
        "nazwa_klastra": _nazwa_segmentu(klastr_id, n_clusters),
        "przynaleznosci": przynaleznosci,
        "przynaleznosci_proc": przynaleznosci_proc,
        "pewnosc": round(pewnosc, 4),
        "czy_graniczna": bool(pewnosc < PROG_GRANICZNY),
    }
    if "id" in wiersz and pd.notna(wiersz["id"]):
        rekord["id"] = int(wiersz["id"])
    return rekord


def trenuj_i_zapisz_fcm(
    dane: pd.DataFrame | list[dict[str, Any]] | None = None,
    n_clusters: int = DEFAULT_N_CLUSTERS,
    m: float = DEFAULT_FUZZINESS_M,
    error: float = DEFAULT_ERROR,
    maxiter: int = DEFAULT_MAXITER,
    model_path: Path | str = DEFAULT_FCM_MODEL_PATH,
    database_url: str | None = None,
    zrodlo_danych: str | None = None,
) -> dict[str, Any]:
    """Trenuje Fuzzy C-Means na cechach [metraz, cena, liczba_pokoi, czynsz, cena_m2] i zapisuje .joblib."""
    if n_clusters < 2:
        raise ValueError("Liczba klastrow n_clusters musi wynosic co najmniej 2.")
    if m <= 1.0:
        raise ValueError("Parametr rozmycia m musi byc wiekszy od 1.0.")

    if dane is None:
        try:
            surowe = wczytaj_oferty_z_bazy(database_url=database_url)
            zrodlo = "postgresql"
        except Exception:
            surowe = wczytaj_oferty_z_json()
            zrodlo = "json"
    else:
        surowe = dane
        zrodlo = zrodlo_danych or "payload"

    x_scaled, scaler, df_clean = przygotuj_macierz_klastrowania(surowe)
    if len(df_clean) < max(n_clusters + 2, 5):
        raise ValueError("Za malo poprawnych ofert do uruchomienia klastrowania FCM.")

    cntr_sorted, cntr_orig_sorted, u_sorted, labels, _, fpc, silhouette = _uruchom_cmeans(
        x_scaled=x_scaled,
        scaler=scaler,
        n_clusters=n_clusters,
        m=m,
        error=error,
        maxiter=maxiter,
    )

    segmenty = []
    for k in range(n_clusters):
        c_metraz, c_cena, c_pokoje, c_czynsz, c_cena_m2 = cntr_orig_sorted[k]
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

    przypisania = [
        _zbuduj_rekord_przypisania(df_clean.iloc[idx], u_sorted[:, idx], n_clusters)
        for idx in range(len(df_clean))
    ]
    przyklady_graniczne = sorted(przypisania, key=lambda r: r["pewnosc"])[:5]
    liczba_granicznych = sum(1 for r in przypisania if r["czy_graniczna"])

    artefakt = {
        "algorithm": "FuzzyCMeans",
        "cntr": cntr_sorted,
        "scaler": scaler,
        "n_clusters": int(n_clusters),
        "m": float(m),
        "error": float(error),
        "maxiter": int(maxiter),
        "fpc": round(fpc, 4),
        "silhouette_score": round(silhouette, 4) if silhouette is not None else None,
        "cechy": list(CECHY_KLASTROWANIA),
        "nazwy_segmentow": {k: _nazwa_segmentu(k, n_clusters) for k in range(n_clusters)},
        "segmenty": segmenty,
        "liczba_ofert": int(len(df_clean)),
        "liczba_granicznych": int(liczba_granicznych),
        "przyklady_graniczne": przyklady_graniczne,
        "zrodlo_danych": zrodlo,
    }

    target_path = Path(model_path)
    target_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artefakt, target_path)

    return {**artefakt, "przypisania": przypisania}


def zaladuj_lub_trenuj_fcm(
    model_path: Path | str = DEFAULT_FCM_MODEL_PATH,
    wymus_trening: bool = False,
) -> dict[str, Any]:
    """Wczytuje model FCM z pliku .joblib albo trenuje go automatycznie przy pierwszym wywolaniu."""
    target_path = Path(model_path)
    if not wymus_trening and target_path.exists():
        return joblib.load(target_path)
    return trenuj_i_zapisz_fcm(model_path=target_path)


def przypisz_klaster_fcm(
    payload: dict[str, Any],
    artefakt: dict[str, Any] | None = None,
    model_path: Path | str = DEFAULT_FCM_MODEL_PATH,
) -> dict[str, Any]:
    """Wylicza wektor przynaleznosci FCM oraz dominujacy Klastr_ID dla pojedynczego mieszkania."""
    model_data = artefakt if artefakt is not None else zaladuj_lub_trenuj_fcm(model_path=model_path)
    dane_wejsciowe = waliduj_dane_klastrowania(payload)

    df_input = pd.DataFrame([dane_wejsciowe])[["metraz", "cena", "liczba_pokoi", "czynsz"]]
    x_new, _, _ = przygotuj_macierz_klastrowania(df_input, scaler=model_data["scaler"])

    u_new, _, _, _, _, _ = fuzz.cluster.cmeans_predict(
        x_new.T,
        model_data["cntr"],
        m=model_data["m"],
        error=model_data["error"],
        maxiter=model_data["maxiter"],
        seed=RANDOM_STATE,
    )

    wektor = u_new[:, 0]
    n_clusters = int(model_data["n_clusters"])
    klastr_id = int(np.argmax(wektor))
    pewnosc = float(wektor[klastr_id])

    return {
        "algorithm": "FuzzyCMeans",
        "klastr_id": klastr_id,
        "nazwa_klastra": _nazwa_segmentu(klastr_id, n_clusters),
        "przynaleznosci": [round(float(v), 4) for v in wektor],
        "przynaleznosci_proc": {
            _nazwa_segmentu(k, n_clusters): round(float(wektor[k]) * 100.0, 2)
            for k in range(n_clusters)
        },
        "pewnosc": round(pewnosc, 4),
        "czy_graniczna": bool(pewnosc < PROG_GRANICZNY),
        "cena_m2": round(dane_wejsciowe["cena"] / dane_wejsciowe["metraz"], 2),
        "dane_wejsciowe": dane_wejsciowe,
    }


def porownaj_parametr_m(
    dane: pd.DataFrame | list[dict[str, Any]] | None = None,
    wartosci_m: tuple[float, ...] = (1.5, 2.0, 2.5),
    n_clusters: int = DEFAULT_N_CLUSTERS,
) -> list[dict[str, Any]]:
    """Porownuje jakosc grupowania FCM (FPC i Silhouette) dla roznych wartosci parametru rozmycia m."""
    if dane is None:
        try:
            surowe = wczytaj_oferty_z_bazy()
        except Exception:
            surowe = wczytaj_oferty_z_json()
    else:
        surowe = dane

    x_scaled, scaler, _ = przygotuj_macierz_klastrowania(surowe)
    wyniki = []
    for m_val in wartosci_m:
        _, _, u_sorted, labels, _, fpc, silhouette = _uruchom_cmeans(
            x_scaled=x_scaled,
            scaler=scaler,
            n_clusters=n_clusters,
            m=float(m_val),
            error=DEFAULT_ERROR,
            maxiter=DEFAULT_MAXITER,
        )
        max_u = u_sorted.max(axis=0)
        wyniki.append({
            "m": float(m_val),
            "fpc": round(fpc, 4),
            "silhouette_score": round(silhouette, 4) if silhouette is not None else None,
            "liczba_granicznych": int((max_u < PROG_GRANICZNY).sum()),
            "liczebnosci": {
                _nazwa_segmentu(k, n_clusters): int((labels == k).sum())
                for k in range(n_clusters)
            },
        })
    return wyniki


if __name__ == "__main__":
    wynik = trenuj_i_zapisz_fcm()
    print(
        f"Algorytm: {wynik['algorithm']} | Zrodlo: {wynik['zrodlo_danych']} | "
        f"Oferty: {wynik['liczba_ofert']} | FPC: {wynik['fpc']} | "
        f"Silhouette: {wynik['silhouette_score']} | Granicznych: {wynik['liczba_granicznych']}"
    )
    for seg in wynik["segmenty"]:
        c = seg["centroid"]
        print(
            f"  [{seg['klastr_id']}] {seg['nazwa']} ({seg['liczba_ofert']} szt.): "
            f"metraz={c['metraz']} m2, cena={c['cena']:.0f} PLN ({c['cena_m2']:.0f} PLN/m2), "
            f"pokoje={c['liczba_pokoi']}, czynsz={c['czynsz']:.0f} PLN"
        )
    print("Porownanie parametru m:", porownaj_parametr_m())
