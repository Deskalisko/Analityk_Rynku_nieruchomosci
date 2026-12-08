"""Wspolny modul preprocessingu danych Rzeszowa pod regresje (ML 1) i klastrowanie (ML 2)."""
import json
import os
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import psycopg
from psycopg.rows import dict_row
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

RANDOM_STATE = 42
TEST_SIZE = 0.2
KOLUMNA_CELU = "cena"
CECHY_REGRESJI_NUM = ["metraz", "liczba_pokoi", "czynsz"]
CECHY_REGRESJI_KAT = ["osiedle"]
CECHY_KLASTROWANIA = ["metraz", "cena", "liczba_pokoi", "czynsz"]

DATA_JSON_PATH = Path(__file__).resolve().parent / "data" / "ogloszenia_rzeszow.json"
DEFAULT_DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:123@postgres:5432/analityk_nieruchomosci",
)


def wczytaj_oferty_z_json(sciezka: Path | str | None = None) -> list[dict[str, Any]]:
    """Wczytuje surowe oferty z pliku JSON (tryb offline lub testy)."""
    target = Path(sciezka) if sciezka is not None else DATA_JSON_PATH
    with target.open("r", encoding="utf-8") as plik:
        return json.load(plik)


def wczytaj_oferty_z_bazy(
    database_url: str | None = None,
    tylko_aktywne: bool = True,
) -> list[dict[str, Any]]:
    """Pobiera oferty z bazy PostgreSQL wraz z nazwa osiedla."""
    dsn = database_url or DEFAULT_DATABASE_URL
    warunek = "WHERE o.aktywne = TRUE" if tylko_aktywne else ""
    sql = f"""
        SELECT
            o.id,
            o.tytul,
            o.osiedle_id,
            os.nazwa AS osiedle,
            o.spoldzielnia_id,
            o.cena,
            o.sugerowana_cena_ai,
            o.metraz,
            o.liczba_pokoi,
            o.czynsz,
            o.pietro,
            o.rok_budowy,
            o.klastr_id
        FROM ogloszenia o
        JOIN osiedla os ON os.id = o.osiedle_id
        {warunek}
        ORDER BY o.id
    """
    with psycopg.connect(dsn, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            cur.execute(sql)
            return list(cur.fetchall())


def przygotuj_dataframe(dane: pd.DataFrame | list[dict[str, Any]]) -> pd.DataFrame:
    """Czysci braki, rzutuje typy numeryczne i odrzuca rekordy z blednymi danymi krytycznymi."""
    df = dane.copy() if isinstance(dane, pd.DataFrame) else pd.DataFrame(dane)
    if df.empty:
        return pd.DataFrame(columns=CECHY_REGRESJI_NUM + CECHY_REGRESJI_KAT + [KOLUMNA_CELU])

    #Ujednolicenie nazwy kolumny osiedla z payloadow API i z bazy
    if "osiedle" not in df.columns and "osiedle_nazwa" in df.columns:
        df["osiedle"] = df["osiedle_nazwa"]

    for kolumna in ("cena", "metraz", "liczba_pokoi", "czynsz", "pietro", "rok_budowy"):
        if kolumna not in df.columns:
            df[kolumna] = np.nan
        df[kolumna] = pd.to_numeric(df[kolumna], errors="coerce")

    if "osiedle" not in df.columns:
        df["osiedle"] = "Nieznane"
    else:
        df["osiedle"] = (
            df["osiedle"]
            .fillna("Nieznane")
            .astype(str)
            .str.strip()
            .replace({"": "Nieznane", "None": "Nieznane", "nan": "Nieznane"})
        )

    #Ujemny czynsz zamieniamy na NaN do bezpiecznej imputacji mediana na train
    df.loc[df["czynsz"] < 0, "czynsz"] = np.nan

    #Odrzucamy wiersze bez poprawnych wartosci kluczowych
    poprawne = (
        df["cena"].notna() & (df["cena"] > 0)
        & df["metraz"].notna() & (df["metraz"] > 0)
        & df["liczba_pokoi"].notna() & (df["liczba_pokoi"] > 0)
    )
    return df.loc[poprawne].reset_index(drop=True)


def podziel_dane_regresji(
    df: pd.DataFrame,
    test_size: float = TEST_SIZE,
    random_state: int = RANDOM_STATE,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.Series, pd.Series]:
    """Dzieli wyczyszczone dane 80/20 przed dopasowaniem jakichkolwiek enkoderow lub skalerow."""
    cechy = CECHY_REGRESJI_NUM + CECHY_REGRESJI_KAT
    x = df[cechy].copy()
    y = df[KOLUMNA_CELU].copy()
    return train_test_split(x, y, test_size=test_size, random_state=random_state)


def odfiltruj_anomalie_regresji(
    x_train: pd.DataFrame,
    y_train: pd.Series,
    mnoznik_iqr: float = 1.5,
) -> tuple[pd.DataFrame, pd.Series, tuple[float, float] | None]:
    """Odcina skrajne ceny za m2 w zbiorze train metoda IQR, zeby anomalie nie psuly wag regresji."""
    if len(x_train) < 10:
        return x_train, y_train, None

    cena_m2 = y_train / x_train["metraz"]
    q1 = float(cena_m2.quantile(0.25))
    q3 = float(cena_m2.quantile(0.75))
    iqr = q3 - q1
    dolna = q1 - mnoznik_iqr * iqr
    gorna = q3 + mnoznik_iqr * iqr

    maska = (cena_m2 >= dolna) & (cena_m2 <= gorna)
    if int(maska.sum()) < 4:
        return x_train, y_train, None

    return x_train.loc[maska].copy(), y_train.loc[maska].copy(), (dolna, gorna)


def zbuduj_preprocesor_regresji(skaluj_numeryczne: bool = False) -> ColumnTransformer:
    """Tworzy niedopasowany ColumnTransformer dla cech numerycznych i osiedla (OHE)."""
    kroki_num: list[tuple[str, Any]] = [("imputer", SimpleImputer(strategy="median"))]
    if skaluj_numeryczne:
        kroki_num.append(("scaler", StandardScaler()))

    potok_num = Pipeline(steps=kroki_num)
    potok_kat = Pipeline(steps=[
        ("imputer", SimpleImputer(strategy="most_frequent")),
        ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
    ])

    return ColumnTransformer(
        transformers=[
            ("num", potok_num, CECHY_REGRESJI_NUM),
            ("cat", potok_kat, CECHY_REGRESJI_KAT),
        ]
    )


def przygotuj_zbiory_regresji(
    dane: pd.DataFrame | list[dict[str, Any]],
    test_size: float = TEST_SIZE,
    random_state: int = RANDOM_STATE,
    skaluj_numeryczne: bool = False,
) -> dict[str, Any]:
    """Czysci dane, wykonuje podzial 80/20 i dopasowuje preprocesor wylacznie na X_train."""
    df_clean = przygotuj_dataframe(dane)
    x_train, x_test, y_train, y_test = podziel_dane_regresji(
        df_clean,
        test_size=test_size,
        random_state=random_state,
    )

    preprocesor = zbuduj_preprocesor_regresji(skaluj_numeryczne=skaluj_numeryczne)
    #fit dopasowujemy wylacznie na X_train, aby zapobiec wyciekowi danych (data leakage)
    x_train_t = preprocesor.fit_transform(x_train)
    x_test_t = preprocesor.transform(x_test)

    return {
        "df_clean": df_clean,
        "X_train": x_train,
        "X_test": x_test,
        "y_train": y_train,
        "y_test": y_test,
        "X_train_t": x_train_t,
        "X_test_t": x_test_t,
        "preprocesor": preprocesor,
        "nazwy_cech": list(preprocesor.get_feature_names_out()),
    }


def przygotuj_macierz_klastrowania(
    dane: pd.DataFrame | list[dict[str, Any]],
    scaler: Pipeline | None = None,
) -> tuple[np.ndarray, Pipeline, pd.DataFrame]:
    """Przygotowuje standaryzowana macierz cech [metraz, cena, liczba_pokoi, czynsz] pod K-Means/DBSCAN/FCM."""
    df_clean = przygotuj_dataframe(dane)
    macierz = df_clean[CECHY_KLASTROWANIA].copy()

    if scaler is None:
        scaler = Pipeline(steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ])
        x_scaled = scaler.fit_transform(macierz)
    else:
        x_scaled = scaler.transform(macierz)

    return x_scaled, scaler, df_clean


if __name__ == "__main__":
    try:
        surowe = wczytaj_oferty_z_bazy()
        zrodlo = "PostgreSQL"
    except Exception:
        surowe = wczytaj_oferty_z_json()
        zrodlo = "JSON (fallback)"

    zbiory = przygotuj_zbiory_regresji(surowe, skaluj_numeryczne=True)
    x_cluster, _, _ = przygotuj_macierz_klastrowania(surowe)
    print(
        f"Zrodlo: {zrodlo} | Oczyszczone oferty: {len(zbiory['df_clean'])} | "
        f"Train/Test: {len(zbiory['X_train'])}/{len(zbiory['X_test'])} | "
        f"Cechy po OHE: {zbiory['X_train_t'].shape[1]} | "
        f"Macierz klastrowania: {x_cluster.shape}"
    )
