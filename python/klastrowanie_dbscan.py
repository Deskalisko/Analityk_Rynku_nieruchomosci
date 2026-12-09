"""Klastrowanie gestosciowe DBSCAN i wykrywanie anomalii rynkowych (-1) dla ofert w Rzeszowie."""
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import DBSCAN
from sklearn.metrics import silhouette_score
from sklearn.neighbors import NearestNeighbors

from preprocessing import (
    CECHY_KLASTROWANIA,
    przygotuj_macierz_klastrowania,
    wczytaj_oferty_z_bazy,
    wczytaj_oferty_z_json,
)
from walidacja import waliduj_oferte_do_klastrowania

MODELS_DIR = Path(__file__).resolve().parent / "models"
DEFAULT_DBSCAN_MODEL_PATH = MODELS_DIR / "dbscan_model.joblib"
DEFAULT_EPS = 0.80
DEFAULT_MIN_SAMPLES = 5


def uruchom_dbscan(
    x_scaled: np.ndarray,
    eps: float = DEFAULT_EPS,
    min_samples: int = DEFAULT_MIN_SAMPLES,
) -> tuple[DBSCAN, np.ndarray]:
    """Dopasowuje model DBSCAN do standaryzowanej macierzy cech."""
    if isinstance(eps, bool) or float(eps) <= 0.0:
        raise ValueError("Parametr eps musi byc liczba wieksza od 0.")
    if isinstance(min_samples, bool) or int(min_samples) < 2 or float(min_samples) != int(min_samples):
        raise ValueError("Parametr min_samples musi byc liczba calkowita co najmniej 2.")

    model = DBSCAN(eps=float(eps), min_samples=int(min_samples), metric="euclidean")
    labels = model.fit_predict(x_scaled)
    return model, labels


def _przenumeruj_klastry_po_cenie(labels: np.ndarray, ceny: np.ndarray) -> np.ndarray:
    """Pozostawia -1 dla anomalii i przenumerowuje klastry >= 0 rosnaco po sredniej cenie."""
    klastry = sorted({int(x) for x in labels if x >= 0})
    if not klastry:
        return labels.copy()

    kolejnosc = sorted(klastry, key=lambda k: float(np.mean(ceny[labels == k])))
    mapa = {stary: nowy for nowy, stary in enumerate(kolejnosc)}
    wynik = labels.copy()
    for stary, nowy in mapa.items():
        wynik[labels == stary] = nowy
    return wynik


def oblicz_silhouette_bez_szumu(
    x_scaled: np.ndarray,
    labels: np.ndarray,
) -> float | None:
    """Wylicza Silhouette Score dla DBSCAN po odfiltrowaniu punktow szumu (-1)."""
    maska = labels != -1
    liczba_punktow = int(maska.sum())
    if liczba_punktow < 3:
        return None

    unikalne = {int(x) for x in labels[maska]}
    if not (1 < len(unikalne) < liczba_punktow):
        return None

    wynik = float(silhouette_score(x_scaled[maska], labels[maska], metric="euclidean"))
    return round(wynik, 4)


def wyznacz_odleglosci_k_sasiadow(
    x_scaled: np.ndarray,
    k: int = DEFAULT_MIN_SAMPLES,
) -> dict[str, float]:
    """Wylicza kwantyle odleglosci do k-tego sasiada (k-distance) pod dobor eps."""
    if len(x_scaled) < 2:
        raise ValueError("Za malo punktow do wyznaczenia odleglosci k-sasiadow.")
    n_neighbors = min(max(int(k), 2), len(x_scaled))
    nn = NearestNeighbors(n_neighbors=n_neighbors, metric="euclidean")
    nn.fit(x_scaled)
    dists, _ = nn.kneighbors(x_scaled)
    k_dists = dists[:, -1]

    return {
        "p50": round(float(np.percentile(k_dists, 50)), 4),
        "p75": round(float(np.percentile(k_dists, 75)), 4),
        "p85": round(float(np.percentile(k_dists, 85)), 4),
        "p90": round(float(np.percentile(k_dists, 90)), 4),
        "p95": round(float(np.percentile(k_dists, 95)), 4),
        "max": round(float(np.max(k_dists)), 4),
    }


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


def eksperyment_parametrow_dbscan(
    dane: pd.DataFrame | list[dict[str, Any]] | None = None,
    wartosci_eps: tuple[float, ...] = (0.6, 0.8, 1.0, 1.2, 1.4),
    wartosci_min_samples: tuple[int, ...] = (4, 5, 6),
    database_url: str | None = None,
) -> list[dict[str, Any]]:
    """Porownuje liczbe klastrow i anomalii (-1) dla siatki parametrow eps i min_samples."""
    surowe, _ = _wczytaj_surowe_oferty(dane, database_url=database_url, zrodlo_danych=None)
    x_scaled, _, df_clean = przygotuj_macierz_klastrowania(surowe)
    ceny = df_clean["cena"].to_numpy(dtype=float)

    wyniki = []
    for min_s in wartosci_min_samples:
        for eps_val in wartosci_eps:
            _, surowe_labels = uruchom_dbscan(x_scaled, eps=float(eps_val), min_samples=int(min_s))
            labels = _przenumeruj_klastry_po_cenie(surowe_labels, ceny)
            klastry = sorted({int(x) for x in labels if x >= 0})
            liczba_anomalii = int((labels == -1).sum())
            liczebnosci = {str(k): int((labels == k).sum()) for k in klastry}
            liczebnosci["-1"] = liczba_anomalii

            wyniki.append({
                "eps": float(eps_val),
                "min_samples": int(min_s),
                "liczba_klastrow": len(klastry),
                "liczba_anomalii": liczba_anomalii,
                "odsetek_anomalii_proc": round(liczba_anomalii * 100.0 / len(df_clean), 2),
                "silhouette_score": oblicz_silhouette_bez_szumu(x_scaled, labels),
                "liczebnosci": liczebnosci,
            })
    return wyniki


def _zbuduj_rekord_dbscan(wiersz: pd.Series, klastr_id: int) -> dict[str, Any]:
    czynsz_val = None if pd.isna(wiersz.get("czynsz")) else round(float(wiersz["czynsz"]), 2)
    rekord: dict[str, Any] = {
        "osiedle": str(wiersz["osiedle"]) if "osiedle" in wiersz else None,
        "cena": round(float(wiersz["cena"]), 2),
        "metraz": round(float(wiersz["metraz"]), 2),
        "liczba_pokoi": int(wiersz["liczba_pokoi"]),
        "czynsz": czynsz_val,
        "cena_m2": round(float(wiersz["cena_m2"]), 2),
        "klastr_id": int(klastr_id),
        "czy_anomalia": bool(int(klastr_id) == -1),
    }
    if "id" in wiersz and pd.notna(wiersz["id"]):
        rekord["id"] = int(wiersz["id"])
    if "tytul" in wiersz and pd.notna(wiersz["tytul"]):
        rekord["tytul"] = str(wiersz["tytul"])
    return rekord


def trenuj_i_zapisz_dbscan(
    dane: pd.DataFrame | list[dict[str, Any]] | None = None,
    eps: float = DEFAULT_EPS,
    min_samples: int = DEFAULT_MIN_SAMPLES,
    model_path: Path | str = DEFAULT_DBSCAN_MODEL_PATH,
    database_url: str | None = None,
    zrodlo_danych: str | None = None,
) -> dict[str, Any]:
    """Trenuje DBSCAN na 5 standaryzowanych cechach, wykrywa anomalie (-1) i zapisuje .joblib."""
    if isinstance(eps, bool) or float(eps) <= 0.0:
        raise ValueError("Parametr eps musi byc liczba wieksza od 0.")
    if isinstance(min_samples, bool) or int(min_samples) < 2 or float(min_samples) != int(min_samples):
        raise ValueError("Parametr min_samples musi byc liczba calkowita co najmniej 2.")

    surowe, zrodlo = _wczytaj_surowe_oferty(dane, database_url=database_url, zrodlo_danych=zrodlo_danych)
    x_scaled, scaler, df_clean = przygotuj_macierz_klastrowania(surowe)
    if len(df_clean) < max(int(min_samples) + 1, 5):
        raise ValueError("Za malo poprawnych ofert do uruchomienia klastrowania DBSCAN.")

    model, surowe_labels = uruchom_dbscan(x_scaled, eps=float(eps), min_samples=int(min_samples))
    ceny = df_clean["cena"].to_numpy(dtype=float)
    labels = _przenumeruj_klastry_po_cenie(surowe_labels, ceny)

    #punkty rdzeniowe zapisujemy pod przyszla klasyfikacje pojedynczych ofert (#83)
    core_indices = model.core_sample_indices_
    core_components = x_scaled[core_indices].copy() if len(core_indices) > 0 else np.empty((0, x_scaled.shape[1]))
    core_labels = labels[core_indices].copy() if len(core_indices) > 0 else np.empty((0,), dtype=int)

    klastry_ids = sorted({int(x) for x in labels if x >= 0})
    klastry = []
    for k in klastry_ids:
        maska = labels == k
        podzbior = df_clean.loc[maska]
        czynsz_sr = podzbior["czynsz"].dropna()
        klastry.append({
            "klastr_id": k,
            "liczba_ofert": int(maska.sum()),
            "srednia_cena": round(float(podzbior["cena"].mean()), 2),
            "sredni_metraz": round(float(podzbior["metraz"].mean()), 2),
            "srednia_cena_m2": round(float(podzbior["cena_m2"].mean()), 2),
            "sredni_czynsz": round(float(czynsz_sr.mean()), 2) if len(czynsz_sr) > 0 else None,
            "srednia_liczba_pokoi": round(float(podzbior["liczba_pokoi"].mean()), 2),
        })

    przypisania = [
        _zbuduj_rekord_dbscan(df_clean.iloc[idx], int(labels[idx]))
        for idx in range(len(df_clean))
    ]
    anomalie = sorted(
        [r for r in przypisania if r["czy_anomalia"]],
        key=lambda r: r["cena_m2"],
        reverse=True,
    )
    liczba_anomalii = len(anomalie)
    k_distance_kwantyle = wyznacz_odleglosci_k_sasiadow(x_scaled, k=int(min_samples))
    silhouette = oblicz_silhouette_bez_szumu(x_scaled, labels)
    liczba_do_silhouette = int((labels != -1).sum())

    artefakt = {
        "algorithm": "DBSCAN",
        "scaler": scaler,
        "eps": float(eps),
        "min_samples": int(min_samples),
        "cechy": list(CECHY_KLASTROWANIA),
        "core_components": core_components,
        "core_labels": core_labels,
        "k_distance_kwantyle": k_distance_kwantyle,
        "silhouette_score": silhouette,
        "liczba_punktow_do_silhouette": liczba_do_silhouette,
        "liczba_ofert": int(len(df_clean)),
        "liczba_klastrow": len(klastry_ids),
        "liczba_anomalii": int(liczba_anomalii),
        "odsetek_anomalii_proc": round(liczba_anomalii * 100.0 / len(df_clean), 2),
        "klastry": klastry,
        "anomalie": anomalie,
        "zrodlo_danych": zrodlo,
    }

    target_path = Path(model_path)
    target_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artefakt, target_path)

    return {**artefakt, "przypisania": przypisania}


def zaladuj_lub_trenuj_dbscan(
    model_path: Path | str = DEFAULT_DBSCAN_MODEL_PATH,
    wymus_trening: bool = False,
) -> dict[str, Any]:
    """Wczytuje model DBSCAN z pliku .joblib albo trenuje go przy pierwszym wywolaniu."""
    target_path = Path(model_path)
    if not wymus_trening and target_path.exists():
        return joblib.load(target_path)
    return trenuj_i_zapisz_dbscan(model_path=target_path)


def klasyfikuj_oferte_dbscan(
    payload: dict[str, Any],
    artefakt: dict[str, Any] | None = None,
    model_path: Path | str = DEFAULT_DBSCAN_MODEL_PATH,
) -> dict[str, Any]:
    """Klasyfikuje pojedyncza oferte wzgledem punktow rdzeniowych DBSCAN i wykrywa anomalie (-1)."""
    model_data = artefakt if artefakt is not None else zaladuj_lub_trenuj_dbscan(model_path=model_path)
    dane_wejsciowe = waliduj_oferte_do_klastrowania(payload)

    df_input = pd.DataFrame([dane_wejsciowe])[["metraz", "cena", "liczba_pokoi", "czynsz"]]
    x_new, _, _ = przygotuj_macierz_klastrowania(df_input, scaler=model_data["scaler"])

    core_components = model_data["core_components"]
    core_labels = model_data["core_labels"]
    eps = float(model_data["eps"])

    if len(core_components) == 0:
        klastr_id = -1
        czy_anomalia = True
        min_dist = None
    else:
        odleglosci = np.linalg.norm(core_components - x_new[0], axis=1)
        idx = int(np.argmin(odleglosci))
        min_dist = float(odleglosci[idx])
        if min_dist <= eps:
            klastr_id = int(core_labels[idx])
            czy_anomalia = False
        else:
            klastr_id = -1
            czy_anomalia = True

    return {
        "algorithm": "DBSCAN",
        "klastr_id": klastr_id,
        "czy_anomalia": czy_anomalia,
        "odleglosc_do_rdzenia": round(min_dist, 4) if min_dist is not None else None,
        "eps": eps,
        "silhouette_score": model_data.get("silhouette_score"),
        "cena_m2": round(dane_wejsciowe["cena"] / dane_wejsciowe["metraz"], 2),
        "dane_wejsciowe": dane_wejsciowe,
    }


if __name__ == "__main__":
    wynik = trenuj_i_zapisz_dbscan()
    print(
        f"Algorytm: {wynik['algorithm']} | Zrodlo: {wynik['zrodlo_danych']} | "
        f"Oferty: {wynik['liczba_ofert']} | eps={wynik['eps']} | min_samples={wynik['min_samples']} | "
        f"Klastry: {wynik['liczba_klastrow']} | Anomalie (-1): {wynik['liczba_anomalii']} "
        f"({wynik['odsetek_anomalii_proc']}%) | Silhouette (bez -1): {wynik['silhouette_score']}"
    )
    print("Kwantyle k-distance:", wynik["k_distance_kwantyle"])
    for kl in wynik["klastry"]:
        print(
            f"  Klaster {kl['klastr_id']} ({kl['liczba_ofert']} szt.): "
            f"metraz={kl['sredni_metraz']} m2, cena={kl['srednia_cena']:.0f} PLN "
            f"({kl['srednia_cena_m2']:.0f} PLN/m2), pokoje={kl['srednia_liczba_pokoi']}"
        )
    print(f"Wykryte anomalie ({len(wynik['anomalie'])} szt., top 5 po cenie/m2):")
    for anom in wynik["anomalie"][:5]:
        print(
            f"  [-1] {anom.get('osiedle')} | {anom['metraz']} m2 | "
            f"{anom['cena']:.0f} PLN ({anom['cena_m2']:.0f} PLN/m2) | {anom.get('tytul', '')}"
        )
    print("Eksperyment siatki (eps, min_samples):")
    for wiersz in eksperyment_parametrow_dbscan():
        print(
            f"  eps={wiersz['eps']}, min_samples={wiersz['min_samples']} -> "
            f"klastry={wiersz['liczba_klastrow']}, anomalie={wiersz['liczba_anomalii']} "
            f"({wiersz['odsetek_anomalii_proc']}%), silhouette={wiersz['silhouette_score']}"
        )
