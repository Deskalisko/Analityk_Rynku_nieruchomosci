"""Modele regresji (LinearRegression, DecisionTreeRegressor, RandomForestRegressor) do wyceny mieszkan."""
import math
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
import psycopg
from psycopg.rows import dict_row
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, root_mean_squared_error
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeRegressor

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
DEFAULT_MODEL_PATH = MODELS_DIR / "regresja_models.joblib"
DRZEWO_MAX_DEPTH_KANDYDACI: list[int | None] = [3, 4, 5, 6, 8, None]
NAZWY_MODELI = ("LinearRegression", "DecisionTreeRegressor", "RandomForestRegressor")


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


def zbuduj_pipeline_regresji(estimator: Any = None) -> Pipeline:
    """Buduje pipeline z OneHotEncoder dla osiedla oraz wybranym modelem regresji."""
    preprocesor = zbuduj_preprocesor_regresji(skaluj_numeryczne=False)
    model = estimator if estimator is not None else LinearRegression()
    return Pipeline(
        steps=[
            ("preprocessor", preprocesor),
            ("model", model),
        ]
    )


def dobierz_max_depth_drzewa(
    x_train: pd.DataFrame,
    y_train: pd.Series,
    kandydaci: list[int | None] | None = None,
) -> tuple[int | None, list[dict[str, Any]]]:
    """Dobiera najlepsza glebokosc max_depth dla DecisionTree wylacznie przez CV na train."""
    lista_kandydatow = DRZEWO_MAX_DEPTH_KANDYDACI if kandydaci is None else kandydaci
    cv = min(5, len(x_train))
    if cv < 2:
        return 5, []

    wyniki: list[dict[str, Any]] = []
    for depth in lista_kandydatow:
        #kazdy kandydat dostaje swiezy pipeline z OHE dopasowywanym wewnatrz foldow CV
        pipeline = zbuduj_pipeline_regresji(
            DecisionTreeRegressor(max_depth=depth, random_state=RANDOM_STATE)
        )
        scores = cross_val_score(
            pipeline,
            x_train,
            y_train,
            scoring="neg_root_mean_squared_error",
            cv=cv,
        )
        wyniki.append({
            "max_depth": depth,
            "cv_rmse": round(float(-scores.mean()), 2),
        })

    najlepszy = min(wyniki, key=lambda item: item["cv_rmse"])
    return najlepszy["max_depth"], wyniki


def wyciagnij_wagi_cech(pipeline: Pipeline) -> dict[str, float]:
    """Zwraca wagi cech (coef_) lub waznosc cech (feature_importances_) z dopasowanego modelu."""
    preprocesor = pipeline.named_steps["preprocessor"]
    model = pipeline.named_steps["model"]
    nazwy_cech = list(preprocesor.get_feature_names_out())

    if hasattr(model, "coef_"):
        wartosci = model.coef_
    elif hasattr(model, "feature_importances_"):
        wartosci = model.feature_importances_
    else:
        return {}

    return {
        str(nazwa): round(float(wartosc), 4)
        for nazwa, wartosc in zip(nazwy_cech, wartosci)
    }


def _policz_metryki_testowe(
    y_test: pd.Series,
    y_pred_all: Any,
    x_test: pd.DataFrame,
    granice_iqr: tuple[float, float] | None,
) -> dict[str, float]:
    """Liczy MAE i RMSE na calym tescie oraz po odfiltrowaniu anomalii wg granic IQR z train."""
    mae_z_anomaliami = float(mean_absolute_error(y_test, y_pred_all))
    rmse_z_anomaliami = float(root_mean_squared_error(y_test, y_pred_all))

    if granice_iqr is not None:
        dolna, gorna = granice_iqr
        cena_m2_test = y_test / x_test["metraz"]
        maska_test = (cena_m2_test >= dolna) & (cena_m2_test <= gorna)
        if int(maska_test.sum()) > 0:
            y_true_clean = y_test.loc[maska_test]
            y_pred_clean = y_pred_all[maska_test.to_numpy()]
            mae = float(mean_absolute_error(y_true_clean, y_pred_clean))
            rmse = float(root_mean_squared_error(y_true_clean, y_pred_clean))
        else:
            mae = mae_z_anomaliami
            rmse = rmse_z_anomaliami
    else:
        mae = mae_z_anomaliami
        rmse = rmse_z_anomaliami

    return {
        "mae": round(mae, 2),
        "rmse": round(rmse, 2),
        "mae_z_anomaliami": round(mae_z_anomaliami, 2),
        "rmse_z_anomaliami": round(rmse_z_anomaliami, 2),
    }


def trenuj_i_zapisz_model(
    dane: pd.DataFrame | list[dict[str, Any]] | None = None,
    model_path: Path | str = DEFAULT_MODEL_PATH,
    database_url: str | None = None,
    zrodlo_danych: str | None = None,
) -> dict[str, Any]:
    """Trenuje 3 modele regresji na podziale 80/20, wybiera najlepszy po RMSE/MAE i zapisuje .joblib."""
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

    best_depth, tree_cv_wyniki = dobierz_max_depth_drzewa(x_train_fit, y_train_fit)

    estymatory = {
        "LinearRegression": (LinearRegression(), {}),
        "DecisionTreeRegressor": (
            DecisionTreeRegressor(max_depth=best_depth, random_state=RANDOM_STATE),
            {"max_depth": best_depth},
        ),
        "RandomForestRegressor": (
            RandomForestRegressor(n_estimators=100, max_depth=10, random_state=RANDOM_STATE),
            {"n_estimators": 100, "max_depth": 10},
        ),
    }

    modele: dict[str, dict[str, Any]] = {}
    raport_modeli: dict[str, dict[str, Any]] = {}

    #trenujemy wszystkie 3 modele na tych samych danych, zeby admin mogl je porownywac
    for nazwa, (estimator, parametry) in estymatory.items():
        pipeline = zbuduj_pipeline_regresji(estimator)
        pipeline.fit(x_train_fit, y_train_fit)
        y_pred_all = pipeline.predict(x_test)
        metryki = _policz_metryki_testowe(y_test, y_pred_all, x_test, granice_iqr)

        modele[nazwa] = {
            "pipeline": pipeline,
            **metryki,
            "parametry": parametry,
        }
        raport_modeli[nazwa] = {
            **metryki,
            "parametry": parametry,
        }

    #zwyciezca wybierany automatycznie po najnizszym RMSE, a przy remisie po MAE
    best_model = min(
        NAZWY_MODELI,
        key=lambda nazwa: (modele[nazwa]["rmse"], modele[nazwa]["mae"]),
    )

    linear_pipeline = modele["LinearRegression"]["pipeline"]
    wagi_cech = wyciagnij_wagi_cech(linear_pipeline)
    intercept = float(linear_pipeline.named_steps["model"].intercept_)

    osiedla_mapa = pobierz_mape_osiedli(database_url=database_url)
    if not osiedla_mapa and "osiedle_id" in df_clean.columns:
        for _, row in df_clean[["osiedle_id", "osiedle"]].dropna().drop_duplicates().iterrows():
            osiedla_mapa[str(int(row["osiedle_id"]))] = str(row["osiedle"])

    artefakt = {
        "pipeline": modele[best_model]["pipeline"],
        "model_name": best_model,
        "best_model": best_model,
        "mae": modele[best_model]["mae"],
        "rmse": modele[best_model]["rmse"],
        "mae_z_anomaliami": modele[best_model]["mae_z_anomaliami"],
        "rmse_z_anomaliami": modele[best_model]["rmse_z_anomaliami"],
        "modele": modele,
        "raport_modeli": raport_modeli,
        "best_tree_max_depth": best_depth,
        "tree_cv_wyniki": tree_cv_wyniki,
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
    """Wylicza sugerowana cene ze zwyciezcy (lub wybranego modelu) oraz porownanie 3 modeli."""
    model_data = artefakt if artefakt is not None else zaladuj_lub_trenuj_model(model_path=model_path)
    dane_wejsciowe = waliduj_dane_wyceny(payload, osiedla_mapa=model_data.get("osiedla_mapa"))

    dostepne_modele = model_data.get("modele")
    if not dostepne_modele:
        domyslny = model_data["model_name"]
        dostepne_modele = {
            domyslny: {
                "pipeline": model_data["pipeline"],
                "mae": model_data["mae"],
                "rmse": model_data.get("rmse", model_data["mae"]),
            }
        }

    best_model_name = model_data.get("best_model") or model_data["model_name"]
    raw_model = _pobierz_wartosc_pola(payload, "model")
    if raw_model is not None and raw_model != "":
        if not isinstance(raw_model, str) or raw_model.strip() not in dostepne_modele:
            dozwolone = ", ".join(dostepne_modele.keys())
            raise BladWalidacjiDanych({
                "model": f"Nieznany model '{raw_model}'. Dostepne: {dozwolone}."
            })
        wybrany_model_name = raw_model.strip()
    else:
        wybrany_model_name = best_model_name

    df_input = pd.DataFrame([dane_wejsciowe])[CECHY_REGRESJI_NUM + CECHY_REGRESJI_KAT]

    porownanie_modeli: dict[str, dict[str, Any]] = {}
    for nazwa, info in dostepne_modele.items():
        pred_modelu = max(0.0, float(info["pipeline"].predict(df_input)[0]))
        porownanie_modeli[nazwa] = {
            "sugerowana_cena": round(pred_modelu, 2),
            "cena_m2": round(pred_modelu / dane_wejsciowe["metraz"], 2),
            "mae": info["mae"],
            "rmse": info.get("rmse", info["mae"]),
        }

    wybrany = porownanie_modeli[wybrany_model_name]

    return {
        "sugerowana_cena": wybrany["sugerowana_cena"],
        "cena_m2": wybrany["cena_m2"],
        "mae": wybrany["mae"],
        "rmse": wybrany["rmse"],
        "model": wybrany_model_name,
        "best_model": best_model_name,
        "wagi_cech": model_data["wagi_cech"],
        "dane_wejsciowe": dane_wejsciowe,
        "porownanie_modeli": porownanie_modeli,
    }


if __name__ == "__main__":
    wynik = trenuj_i_zapisz_model()
    print(
        f"Zrodlo: {wynik['zrodlo_danych']} | Train/Test: {wynik['train_size']}/{wynik['test_size']} | "
        f"Best tree max_depth: {wynik['best_tree_max_depth']}"
    )
    for nazwa, metryki in wynik["raport_modeli"].items():
        znacznik = " <-- BEST" if nazwa == wynik["best_model"] else ""
        print(
            f"  {nazwa:22s} | MAE: {metryki['mae']:9.2f} PLN | "
            f"RMSE: {metryki['rmse']:9.2f} PLN | params={metryki['parametry']}{znacznik}"
        )
    print(f"Zapisano do: {DEFAULT_MODEL_PATH}")
