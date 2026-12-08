"""Regresja liniowa (LinearRegression) do wyceny cen mieszkan w Rzeszowie."""
import math
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
import psycopg
from psycopg.rows import dict_row
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error
from sklearn.pipeline import Pipeline

from preprocessing import (
    CECHY_REGRESJI_KAT,
    CECHY_REGRESJI_NUM,
    DEFAULT_DATABASE_URL,
    RANDOM_STATE,
    TEST_SIZE,
    odfiltruj_anomalie_regresji,
    podziel_dane_regresji,
    przygotuj_dataframe,
    wczytaj_oferty_z_bazy,
    wczytaj_oferty_z_json,
    zbuduj_preprocesor_regresji,
)
from walidacja import BladWalidacjiDanych, _wyciagnij_nazwe_osiedla_z_obiektu

MODELS_DIR = Path(__file__).resolve().parent / "models"
DEFAULT_MODEL_PATH = MODELS_DIR / "regresja_linear.joblib"


def pobierz_mape_osiedli(database_url: str | None = None) -> dict[str, str]:
    """Pobiera mapowanie osiedle_id -> nazwa z bazy PostgreSQL."""
    dsn = database_url or DEFAULT_DATABASE_URL
    try:
        with psycopg.connect(dsn, row_factory=dict_row) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT id, nazwa FROM osiedla ORDER BY id")
                return {str(row["id"]): str(row["nazwa"]) for row in cur.fetchall()}
    except Exception:
        return {}


def zbuduj_pipeline_regresji() -> Pipeline:
    """Buduje pipeline z OneHotEncoder dla osiedla oraz modelem LinearRegression."""
    preprocesor = zbuduj_preprocesor_regresji(skaluj_numeryczne=False)
    return Pipeline(
        steps=[
            ("preprocessor", preprocesor),
            ("model", LinearRegression()),
        ]
    )


def wyciagnij_wagi_cech(pipeline: Pipeline) -> dict[str, float]:
    """Zwraca wagi cech z dopasowanego modelu LinearRegression."""
    preprocesor = pipeline.named_steps["preprocessor"]
    model: LinearRegression = pipeline.named_steps["model"]
    nazwy_cech = list(preprocesor.get_feature_names_out())
    wagi = {}
    for nazwa, wspolczynnik in zip(nazwy_cech, model.coef_):
        wagi[str(nazwa)] = round(float(wspolczynnik), 4)
    return wagi


def trenuj_i_zapisz_model(
    dane: pd.DataFrame | list[dict[str, Any]] | None = None,
    model_path: Path | str = DEFAULT_MODEL_PATH,
    database_url: str | None = None,
    zrodlo_danych: str | None = None,
) -> dict[str, Any]:
    """Trenuje LinearRegression na podziale 80/20, liczy MAE na tescie i zapisuje artefakt .joblib."""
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

    df_clean = przygotuj_dataframe(surowe)
    if len(df_clean) < 5:
        raise ValueError("Za malo poprawnych rekordow do treningu modelu regresji.")

    x_train, x_test, y_train, y_test = podziel_dane_regresji(
        df_clean,
        test_size=TEST_SIZE,
        random_state=RANDOM_STATE,
    )

    #odcinamy anomalie wylacznie na train (granice z train), zeby DBSCAN dalej je widzial w bazie
    x_train_fit, y_train_fit, granice_iqr = odfiltruj_anomalie_regresji(x_train, y_train)

    pipeline = zbuduj_pipeline_regresji()
    pipeline.fit(x_train_fit, y_train_fit)

    y_pred_all = pipeline.predict(x_test)
    mae_z_anomaliami = float(mean_absolute_error(y_test, y_pred_all))
    if granice_iqr is not None:
        dolna, gorna = granice_iqr
        cena_m2_test = y_test / x_test["metraz"]
        maska_test = (cena_m2_test >= dolna) & (cena_m2_test <= gorna)
        if int(maska_test.sum()) > 0:
            mae = float(mean_absolute_error(y_test.loc[maska_test], y_pred_all[maska_test.to_numpy()]))
        else:
            mae = mae_z_anomaliami
    else:
        mae = mae_z_anomaliami

    wagi_cech = wyciagnij_wagi_cech(pipeline)
    intercept = float(pipeline.named_steps["model"].intercept_)

    osiedla_mapa = pobierz_mape_osiedli(database_url=database_url)
    if not osiedla_mapa and "osiedle_id" in df_clean.columns:
        for _, row in df_clean[["osiedle_id", "osiedle"]].dropna().drop_duplicates().iterrows():
            osiedla_mapa[str(int(row["osiedle_id"]))] = str(row["osiedle"])

    artefakt = {
        "pipeline": pipeline,
        "model_name": "LinearRegression",
        "mae": round(mae, 2),
        "mae_z_anomaliami": round(mae_z_anomaliami, 2),
        "odfiltrowane_anomalie_train": int(len(x_train) - len(x_train_fit)),
        "intercept": round(intercept, 2),
        "wagi_cech": wagi_cech,
        "osiedla_mapa": osiedla_mapa,
        "znane_osiedla": sorted(df_clean["osiedle"].dropna().unique().tolist()),
        "train_size": int(len(x_train_fit)),
        "test_size": int(len(x_test)),
        "zrodlo_danych": zrodlo,
    }

    target_path = Path(model_path)
    target_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artefakt, target_path)
    return artefakt


def zaladuj_lub_trenuj_model(
    model_path: Path | str = DEFAULT_MODEL_PATH,
    wymus_trening: bool = False,
) -> dict[str, Any]:
    """Wczytuje model z pliku .joblib lub trenuje go na nowo, jesli plik nie istnieje."""
    target_path = Path(model_path)
    if not wymus_trening and target_path.exists():
        return joblib.load(target_path)
    return trenuj_i_zapisz_model(model_path=target_path)


def _pobierz_wartosc_pola(payload: dict[str, Any], *klucze: str) -> Any:
    mapa_lower = {str(k).lower(): v for k, v in payload.items()}
    for klucz in klucze:
        if klucz in payload:
            return payload[klucz]
        if klucz.lower() in mapa_lower:
            return mapa_lower[klucz.lower()]
    return None


def _parsuj_liczbe(wartosc: Any, nazwa: str, bledy: dict[str, str], min_val: float | None = None, ostro_wieksza: bool = False) -> float | None:
    if wartosc is None or isinstance(wartosc, bool):
        bledy[nazwa] = f"Pole '{nazwa}' jest wymagane i musi byc liczba."
        return None
    try:
        liczba = float(wartosc)
    except (TypeError, ValueError):
        bledy[nazwa] = f"Pole '{nazwa}' musi byc poprawna liczba."
        return None

    if not math.isfinite(liczba):
        bledy[nazwa] = f"Pole '{nazwa}' ma niepoprawna wartosc."
        return None

    if min_val is not None:
        if ostro_wieksza and liczba <= min_val:
            bledy[nazwa] = f"Pole '{nazwa}' musi byc wieksze od {min_val}."
            return None
        if not ostro_wieksza and liczba < min_val:
            bledy[nazwa] = f"Pole '{nazwa}' nie moze byc mniejsze od {min_val}."
            return None
    return liczba


def waliduj_dane_wyceny(
    payload: dict[str, Any],
    osiedla_mapa: dict[str, str] | None = None,
) -> dict[str, Any]:
    """Waliduje i normalizuje dane wejsciowe do wyceny mieszkania."""
    bledy: dict[str, str] = {}

    raw_metraz = _pobierz_wartosc_pola(payload, "metraz")
    raw_pokoje = _pobierz_wartosc_pola(payload, "liczba_pokoi")
    raw_czynsz = _pobierz_wartosc_pola(payload, "czynsz")
    raw_osiedle = _pobierz_wartosc_pola(payload, "osiedle", "osiedle_nazwa")
    raw_osiedle_id = _pobierz_wartosc_pola(payload, "osiedle_id")

    metraz = _parsuj_liczbe(raw_metraz, "metraz", bledy, min_val=0.0, ostro_wieksza=True)
    pokoje_float = _parsuj_liczbe(raw_pokoje, "liczba_pokoi", bledy, min_val=0.0, ostro_wieksza=True)
    liczba_pokoi = None
    if pokoje_float is not None:
        if not pokoje_float.is_integer():
            bledy["liczba_pokoi"] = "Pole 'liczba_pokoi' musi byc liczba calkowita."
        else:
            liczba_pokoi = int(pokoje_float)

    czynsz: float | None = None
    if raw_czynsz is not None and raw_czynsz != "":
        czynsz = _parsuj_liczbe(raw_czynsz, "czynsz", bledy, min_val=0.0, ostro_wieksza=False)

    osiedle_nazwa, zagniezdzone_id = _wyciagnij_nazwe_osiedla_z_obiektu(raw_osiedle)
    if raw_osiedle_id is None:
        raw_osiedle_id = zagniezdzone_id

    if osiedle_nazwa is not None:
        pass
    elif raw_osiedle_id is not None:
        klucz_id = ""
        if isinstance(raw_osiedle_id, bool):
            bledy["osiedle_id"] = "Pole 'osiedle_id' musi byc liczba calkowita."
        else:
            try:
                id_float = float(raw_osiedle_id)
                if not math.isfinite(id_float) or not id_float.is_integer() or id_float <= 0:
                    bledy["osiedle_id"] = "Pole 'osiedle_id' musi byc dodatnia liczba calkowita."
                else:
                    klucz_id = str(int(id_float))
            except (TypeError, ValueError):
                bledy["osiedle_id"] = "Pole 'osiedle_id' musi byc liczba calkowita."

        if klucz_id:
            mapa = dict(osiedla_mapa or {})
            if klucz_id not in mapa:
                mapa.update(pobierz_mape_osiedli())
            if klucz_id in mapa:
                osiedle_nazwa = mapa[klucz_id]
            else:
                bledy["osiedle_id"] = f"Nie znaleziono osiedla o id={klucz_id}."
    else:
        bledy["osiedle"] = "Wymagane jest podanie pola 'osiedle' lub 'osiedle_id'."

    if bledy:
        raise BladWalidacjiDanych(bledy)

    return {
        "metraz": round(float(metraz), 2),
        "liczba_pokoi": int(liczba_pokoi),
        "czynsz": round(float(czynsz), 2) if czynsz is not None else None,
        "osiedle": osiedle_nazwa,
    }


def wycen_mieszkanie(
    payload: dict[str, Any],
    artefakt: dict[str, Any] | None = None,
    model_path: Path | str = DEFAULT_MODEL_PATH,
) -> dict[str, Any]:
    """Wylicza sugerowana cene mieszkania bez zapisu do bazy danych."""
    model_data = artefakt if artefakt is not None else zaladuj_lub_trenuj_model(model_path=model_path)
    dane_wejsciowe = waliduj_dane_wyceny(payload, osiedla_mapa=model_data.get("osiedla_mapa"))

    df_input = pd.DataFrame([dane_wejsciowe])[CECHY_REGRESJI_NUM + CECHY_REGRESJI_KAT]
    pipeline: Pipeline = model_data["pipeline"]
    predykcja = max(0.0, float(pipeline.predict(df_input)[0]))
    cena_m2 = predykcja / dane_wejsciowe["metraz"]

    return {
        "sugerowana_cena": round(predykcja, 2),
        "cena_m2": round(cena_m2, 2),
        "mae": model_data["mae"],
        "model": model_data["model_name"],
        "wagi_cech": model_data["wagi_cech"],
        "dane_wejsciowe": dane_wejsciowe,
    }


if __name__ == "__main__":
    wynik = trenuj_i_zapisz_model()
    print(
        f"Model: {wynik['model_name']} | Zrodlo: {wynik['zrodlo_danych']} | "
        f"Train/Test: {wynik['train_size']}/{wynik['test_size']} | "
        f"MAE: {wynik['mae']} PLN | Zapisano: {DEFAULT_MODEL_PATH}"
    )
