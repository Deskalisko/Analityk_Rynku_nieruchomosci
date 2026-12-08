"""Wspolny modul walidacji danych JSON, obslugi bledow HTTP oraz ladowania ofert dla Flaska."""
import math
from typing import Any

from flask import request
import psycopg
from psycopg.rows import dict_row

from preprocessing import (
    DEFAULT_DATABASE_URL,
    przygotuj_dataframe,
    wczytaj_oferty_z_bazy,
    wczytaj_oferty_z_json,
)


class BladZadaniaJSON(ValueError):
    """Wyjatek mapowany na HTTP 400 przy blednym lub brakujacym obiekcie JSON."""

    def __init__(
        self,
        komunikat: str = "Wymagany poprawny obiekt JSON w tresci zadania.",
        szczegoly: dict[str, str] | None = None,
    ):
        super().__init__(komunikat)
        self.komunikat = komunikat
        self.szczegoly = szczegoly


class BladWalidacjiDanych(ValueError):
    """Wyjatek mapowany na HTTP 422 przy niepoprawnych danych wejsciowych."""

    def __init__(
        self,
        szczegoly: dict[str, str],
        komunikat: str = "Blad walidacji danych wejsciowych.",
    ):
        super().__init__(komunikat)
        self.szczegoly = szczegoly
        self.komunikat = komunikat


class BladBazyDanych(RuntimeError):
    """Wyjatek mapowany na HTTP 503 przy braku polaczenia z PostgreSQL."""


def pobierz_json_payload(wymagany: bool = True) -> dict[str, Any]:
    """Odczytuje i waliduje obiekt JSON z ciala zadania HTTP."""
    surowe_body = request.get_data(cache=True)
    if surowe_body is None or surowe_body.strip() == b"":
        if not wymagany:
            return {}
        raise BladZadaniaJSON("Wymagany poprawny obiekt JSON w tresci zadania.")

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        raise BladZadaniaJSON("Wymagany poprawny obiekt JSON w tresci zadania.")
    return payload


def sprawdz_polaczenie_z_baza(
    database_url: str | None = None,
    timeout: int = 2,
) -> bool:
    """Sprawdza dostepnosc bazy PostgreSQL za pomoca prostego zapytania SELECT 1."""
    dsn = database_url or DEFAULT_DATABASE_URL
    try:
        with psycopg.connect(dsn, connect_timeout=timeout) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
                cur.fetchone()
        return True
    except Exception:
        return False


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


def pobierz_wartosc_pola(payload: dict[str, Any], *klucze: str) -> Any:
    """Pobiera wartosc pola z obiektu JSON niezaleznie od wielkosci liter."""
    mapa_lower = {str(k).lower(): v for k, v in payload.items()}
    for klucz in klucze:
        if klucz in payload:
            return payload[klucz]
        if klucz.lower() in mapa_lower:
            return mapa_lower[klucz.lower()]
    return None


def parsuj_liczbe(
    wartosc: Any,
    nazwa: str,
    bledy: dict[str, str],
    min_val: float | None = None,
    ostro_wieksza: bool = False,
) -> float | None:
    """Waliduje wartosc liczbowa i sprawdza opcjonalne ograniczenie dolne."""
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


def _parsuj_osiedle_id(raw_osiedle_id: Any, bledy: dict[str, str]) -> str | None:
    if isinstance(raw_osiedle_id, bool):
        bledy["osiedle_id"] = "Pole 'osiedle_id' musi byc liczba calkowita."
        return None
    try:
        id_float = float(raw_osiedle_id)
    except (TypeError, ValueError):
        bledy["osiedle_id"] = "Pole 'osiedle_id' musi byc liczba calkowita."
        return None

    if not math.isfinite(id_float) or not id_float.is_integer() or id_float <= 0:
        bledy["osiedle_id"] = "Pole 'osiedle_id' musi byc dodatnia liczba calkowita."
        return None
    return str(int(id_float))


def _wyciagnij_nazwe_osiedla_z_obiektu(raw_osiedle: Any) -> tuple[str | None, Any]:
    """Obsluguje string lub zagniezdzony obiekt Eloquent {'id': ..., 'nazwa': ...}."""
    if isinstance(raw_osiedle, dict):
        nazwa = pobierz_wartosc_pola(raw_osiedle, "nazwa", "name")
        os_id = pobierz_wartosc_pola(raw_osiedle, "id")
        if nazwa is not None and not isinstance(nazwa, bool) and str(nazwa).strip() != "":
            return str(nazwa).strip(), os_id
        return None, os_id
    if raw_osiedle is not None and not isinstance(raw_osiedle, bool) and str(raw_osiedle).strip() != "":
        return str(raw_osiedle).strip(), None
    return None, None


def normalizuj_oferte_z_laravela(
    rekord: dict[str, Any],
    osiedla_mapa: dict[str, str] | None = None,
    database_url: str | None = None,
) -> dict[str, Any]:
    """Normalizuje pojedynczy rekord oferty przeslany w JSON z Laravela."""
    znormalizowany: dict[str, Any] = {}
    for pole in ("id", "cena", "metraz", "liczba_pokoi", "czynsz", "pietro", "rok_budowy"):
        wartosc = pobierz_wartosc_pola(rekord, pole)
        if wartosc is not None:
            znormalizowany[pole] = wartosc

    raw_osiedle = pobierz_wartosc_pola(rekord, "osiedle", "osiedle_nazwa")
    osiedle_nazwa, zagniezdzone_id = _wyciagnij_nazwe_osiedla_z_obiektu(raw_osiedle)
    raw_osiedle_id = pobierz_wartosc_pola(rekord, "osiedle_id")
    if raw_osiedle_id is None:
        raw_osiedle_id = zagniezdzone_id

    if raw_osiedle_id is not None:
        znormalizowany["osiedle_id"] = raw_osiedle_id

    if osiedle_nazwa is not None:
        znormalizowany["osiedle"] = osiedle_nazwa
    elif raw_osiedle_id is not None and not isinstance(raw_osiedle_id, bool):
        try:
            klucz_id = str(int(float(raw_osiedle_id)))
        except (TypeError, ValueError):
            klucz_id = ""
        if klucz_id:
            mapa = osiedla_mapa if osiedla_mapa is not None else pobierz_mape_osiedli(database_url=database_url)
            if klucz_id in mapa:
                znormalizowany["osiedle"] = mapa[klucz_id]

    return znormalizowany


def waliduj_oferte_do_klastrowania(
    payload: dict[str, Any],
    osiedla_mapa: dict[str, str] | None = None,
    database_url: str | None = None,
) -> dict[str, Any]:
    """Waliduje i normalizuje pojedyncza oferte dla endpointow klastrowania."""
    bledy: dict[str, str] = {}

    raw_cena = pobierz_wartosc_pola(payload, "cena")
    raw_metraz = pobierz_wartosc_pola(payload, "metraz")
    raw_pokoje = pobierz_wartosc_pola(payload, "liczba_pokoi")
    raw_czynsz = pobierz_wartosc_pola(payload, "czynsz")
    raw_osiedle = pobierz_wartosc_pola(payload, "osiedle", "osiedle_nazwa")
    raw_osiedle_id = pobierz_wartosc_pola(payload, "osiedle_id")

    cena = parsuj_liczbe(raw_cena, "cena", bledy, min_val=0.0, ostro_wieksza=True)
    metraz = parsuj_liczbe(raw_metraz, "metraz", bledy, min_val=0.0, ostro_wieksza=True)
    pokoje_float = parsuj_liczbe(raw_pokoje, "liczba_pokoi", bledy, min_val=0.0, ostro_wieksza=True)
    liczba_pokoi = None
    if pokoje_float is not None:
        if not pokoje_float.is_integer():
            bledy["liczba_pokoi"] = "Pole 'liczba_pokoi' musi byc liczba calkowita."
        else:
            liczba_pokoi = int(pokoje_float)

    czynsz: float | None = None
    if raw_czynsz is not None and raw_czynsz != "":
        czynsz = parsuj_liczbe(raw_czynsz, "czynsz", bledy, min_val=0.0, ostro_wieksza=False)

    osiedle_nazwa, zagniezdzone_id = _wyciagnij_nazwe_osiedla_z_obiektu(raw_osiedle)
    if raw_osiedle_id is None:
        raw_osiedle_id = zagniezdzone_id

    if osiedle_nazwa is None and raw_osiedle_id is not None:
        klucz_id = _parsuj_osiedle_id(raw_osiedle_id, bledy)
        if klucz_id:
            mapa = dict(osiedla_mapa or {})
            if klucz_id not in mapa:
                mapa.update(pobierz_mape_osiedli(database_url=database_url))
            if klucz_id in mapa:
                osiedle_nazwa = mapa[klucz_id]

    if bledy:
        raise BladWalidacjiDanych(bledy)

    wynik: dict[str, Any] = {
        "cena": round(float(cena), 2),
        "metraz": round(float(metraz), 2),
        "liczba_pokoi": int(liczba_pokoi),
        "czynsz": round(float(czynsz), 2) if czynsz is not None else None,
    }
    if osiedle_nazwa is not None:
        wynik["osiedle"] = osiedle_nazwa
    return wynik


def _znajdz_liste_ofert_w_payloadzie(payload: dict[str, Any]) -> tuple[bool, Any]:
    for klucz in ("oferty", "ogloszenia", "dane"):
        wartosc = pobierz_wartosc_pola(payload, klucz)
        if wartosc is not None:
            return True, wartosc
        mapa_lower = {str(k).lower() for k in payload}
        if klucz in mapa_lower:
            return True, None
    return False, None


def zaladuj_oferty_do_trenowania(
    payload: dict[str, Any] | None = None,
    database_url: str | None = None,
    min_rekordow: int = 5,
    pozwol_json_fallback: bool = False,
) -> tuple[list[dict[str, Any]], str]:
    """Wczytuje oferty z payloadu JSON (Laravel) lub z bazy PostgreSQL do trenowania modeli."""
    dane_zadania = payload if payload is not None else {}

    raw_tylko_aktywne = pobierz_wartosc_pola(dane_zadania, "tylko_aktywne")
    if raw_tylko_aktywne is None:
        tylko_aktywne = True
    elif isinstance(raw_tylko_aktywne, bool):
        tylko_aktywne = raw_tylko_aktywne
    else:
        raise BladWalidacjiDanych({"tylko_aktywne": "Pole 'tylko_aktywne' musi byc wartoscia logiczna (boolean)."})

    raw_zrodlo = pobierz_wartosc_pola(dane_zadania, "zrodlo")
    zrodlo_norm: str | None = None
    if raw_zrodlo is not None:
        if not isinstance(raw_zrodlo, str) or raw_zrodlo.strip().lower() not in (
            "postgres",
            "postgresql",
            "db",
            "baza",
            "payload",
            "json",
        ):
            raise BladWalidacjiDanych({
                "zrodlo": "Dozwolone wartosci pola 'zrodlo' to: 'postgresql', 'payload' lub 'json'."
            })
        zrodlo_norm = raw_zrodlo.strip().lower()

    ma_klucz_ofert, surowe_oferty = _znajdz_liste_ofert_w_payloadzie(dane_zadania)
    if ma_klucz_ofert and surowe_oferty is not None:
        if not isinstance(surowe_oferty, list):
            raise BladWalidacjiDanych({"oferty": "Pole z ofertami musi byc lista obiektow JSON."})
        if len(surowe_oferty) == 0:
            raise BladWalidacjiDanych({"oferty": "Lista ofert nie moze byc pusta."})
        if not all(isinstance(rekord, dict) for rekord in surowe_oferty):
            raise BladWalidacjiDanych({"oferty": "Kazdy element listy ofert musi byc obiektem JSON."})

        potrzebna_mapa = any(
            pobierz_wartosc_pola(r, "osiedle", "osiedle_nazwa") is None
            and pobierz_wartosc_pola(r, "osiedle_id") is not None
            for r in surowe_oferty
        )
        osiedla_mapa = pobierz_mape_osiedli(database_url=database_url) if potrzebna_mapa else {}
        znormalizowane = [
            normalizuj_oferte_z_laravela(rekord, osiedla_mapa=osiedla_mapa, database_url=database_url)
            for rekord in surowe_oferty
        ]

        df_clean = przygotuj_dataframe(znormalizowane)
        if len(df_clean) < min_rekordow:
            raise BladWalidacjiDanych({
                "oferty": (
                    f"Wymagane jest co najmniej {min_rekordow} poprawnych ofert do trenowania "
                    f"(otrzymano {len(df_clean)})."
                )
            })
        return znormalizowane, "payload"

    if zrodlo_norm == "payload":
        raise BladWalidacjiDanych({
            "oferty": "Dla zrodla 'payload' wymagane jest przekazanie listy ofert w polu 'oferty' lub 'ogloszenia'."
        })

    if zrodlo_norm == "json":
        surowe = wczytaj_oferty_z_json()
        df_clean = przygotuj_dataframe(surowe)
        if len(df_clean) < min_rekordow:
            raise BladWalidacjiDanych({
                "oferty": f"Wymagane jest co najmniej {min_rekordow} poprawnych ofert w pliku JSON."
            })
        return surowe, "json"

    try:
        surowe = wczytaj_oferty_z_bazy(database_url=database_url, tylko_aktywne=tylko_aktywne)
        zrodlo_wynik = "postgresql"
    except Exception as exc:
        if pozwol_json_fallback:
            surowe = wczytaj_oferty_z_json()
            zrodlo_wynik = "json"
        else:
            raise BladBazyDanych(f"Nie udalo sie wczytac ofert z bazy PostgreSQL: {exc}") from exc

    df_clean = przygotuj_dataframe(surowe)
    if len(df_clean) < min_rekordow:
        raise BladWalidacjiDanych({
            "oferty": (
                f"Wymagane jest co najmniej {min_rekordow} poprawnych ofert do trenowania "
                f"(wczytano {len(df_clean)})."
            )
        })
    return surowe, zrodlo_wynik
