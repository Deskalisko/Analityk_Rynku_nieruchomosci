"""Porownanie FCM vs K-Means oraz pelne przeliczenie i ocena modeli AI."""
from pathlib import Path
from typing import Any

from sklearn.metrics import adjusted_rand_score

from klastrowanie_dbscan import DEFAULT_DBSCAN_MODEL_PATH, trenuj_i_zapisz_dbscan
from klastrowanie_fcm import DEFAULT_FCM_MODEL_PATH, trenuj_i_zapisz_fcm
from klastrowanie_kmeans import DEFAULT_KMEANS_MODEL_PATH, trenuj_i_zapisz_kmeans
from preprocessing import wczytaj_oferty_z_bazy, wczytaj_oferty_z_json
from regresja import DEFAULT_MODEL_PATH, trenuj_i_zapisz_model


def porownaj_fcm_i_kmeans(
    wynik_fcm: dict[str, Any],
    wynik_kmeans: dict[str, Any],
) -> dict[str, Any]:
    """Porownuje przypisania, metryki i segmenty miedzy Fuzzy C-Means a K-Means."""
    przyp_fcm = wynik_fcm["przypisania"]
    przyp_km = wynik_kmeans["przypisania"]
    if len(przyp_fcm) != len(przyp_km):
        raise ValueError("Rozna liczba przypisan miedzy FCM a K-Means.")

    labels_fcm = [int(r["klastr_id"]) for r in przyp_fcm]
    labels_km = [int(r["klastr_id"]) for r in przyp_km]
    liczba_ofert = len(labels_fcm)
    liczba_zgodnych = sum(1 for a, b in zip(labels_fcm, labels_km) if a == b)
    liczba_roznic = liczba_ofert - liczba_zgodnych
    zgodnosc_proc = round((liczba_zgodnych * 100.0 / liczba_ofert), 2) if liczba_ofert else 0.0
    ari = round(float(adjusted_rand_score(labels_fcm, labels_km)), 4)

    seg_fcm = {int(s["klastr_id"]): s for s in wynik_fcm["segmenty"]}
    seg_km = {int(s["klastr_id"]): s for s in wynik_kmeans["segmenty"]}
    wszystkie_id = sorted(set(seg_fcm.keys()) | set(seg_km.keys()))

    segmenty_porownanie = []
    for kid in wszystkie_id:
        sf = seg_fcm.get(kid, {})
        sk = seg_km.get(kid, {})
        cf = sf.get("centroid", {})
        ck = sk.get("centroid", {})
        segmenty_porownanie.append({
            "klastr_id": kid,
            "nazwa": sf.get("nazwa") or sk.get("nazwa") or f"Segment {kid}",
            "fcm_liczba_ofert": int(sf.get("liczba_ofert", 0)),
            "kmeans_liczba_ofert": int(sk.get("liczba_ofert", 0)),
            "fcm_srednia_cena": cf.get("cena"),
            "kmeans_srednia_cena": ck.get("cena"),
            "fcm_cena_m2": cf.get("cena_m2"),
            "kmeans_cena_m2": ck.get("cena_m2"),
        })

    przyklady_roznic = []
    for rf, rk in zip(przyp_fcm, przyp_km):
        if int(rf["klastr_id"]) != int(rk["klastr_id"]):
            przyklad: dict[str, Any] = {
                "osiedle": rf.get("osiedle"),
                "metraz": rf.get("metraz"),
                "cena": rf.get("cena"),
                "fcm_segment": rf.get("nazwa_klastra"),
                "fcm_przynaleznosci_proc": rf.get("przynaleznosci_proc"),
                "kmeans_segment": rk.get("nazwa_klastra"),
            }
            if "id" in rf:
                przyklad["id"] = rf["id"]
            przyklady_roznic.append(przyklad)
            if len(przyklady_roznic) >= 5:
                break

    return {
        "liczba_ofert": liczba_ofert,
        "liczba_zgodnych": liczba_zgodnych,
        "liczba_roznic": liczba_roznic,
        "zgodnosc_etykiet_proc": zgodnosc_proc,
        "adjusted_rand_index": ari,
        "metryki": {
            "silhouette_fcm": wynik_fcm.get("silhouette_score"),
            "silhouette_kmeans": wynik_kmeans.get("silhouette_score"),
            "fpc_fcm": wynik_fcm.get("fpc"),
            "inertia_kmeans": wynik_kmeans.get("inertia"),
            "liczba_granicznych_fcm": wynik_fcm.get("liczba_granicznych"),
        },
        "segmenty_porownanie": segmenty_porownanie,
        "przyklady_roznic": przyklady_roznic,
    }


def przelicz_i_ocen_modele(
    dane: list[dict[str, Any]] | None = None,
    model_paths: dict[str, Path | str] | None = None,
    database_url: str | None = None,
    zrodlo_danych: str | None = None,
) -> dict[str, Any]:
    """Przelicza od nowa regresje i klastrowanie oraz zwraca pelny raport ewaluacji."""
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

    sciezki = model_paths or {}
    path_reg = sciezki.get("regresja", DEFAULT_MODEL_PATH)
    path_fcm = sciezki.get("fcm", DEFAULT_FCM_MODEL_PATH)
    path_km = sciezki.get("kmeans", DEFAULT_KMEANS_MODEL_PATH)
    path_db = sciezki.get("dbscan", DEFAULT_DBSCAN_MODEL_PATH)

    wynik_reg = trenuj_i_zapisz_model(
        dane=surowe,
        model_path=path_reg,
        database_url=database_url,
        zrodlo_danych=zrodlo,
    )
    wynik_fcm = trenuj_i_zapisz_fcm(
        dane=surowe,
        model_path=path_fcm,
        database_url=database_url,
        zrodlo_danych=zrodlo,
    )
    wynik_km = trenuj_i_zapisz_kmeans(
        dane=surowe,
        model_path=path_km,
        database_url=database_url,
        zrodlo_danych=zrodlo,
    )
    wynik_db = trenuj_i_zapisz_dbscan(
        dane=surowe,
        model_path=path_db,
        database_url=database_url,
        zrodlo_danych=zrodlo,
    )

    porownanie = porownaj_fcm_i_kmeans(wynik_fcm, wynik_km)

    przypisania_ofert = []
    for rf, rk, rdb in zip(wynik_fcm["przypisania"], wynik_km["przypisania"], wynik_db["przypisania"]):
        czy_anomalia = bool(rdb["czy_anomalia"])
        rekord: dict[str, Any] = {
            "klastr_id": -1 if czy_anomalia else int(rf["klastr_id"]),
            "nazwa_klastra": "Anomalia rynkowa" if czy_anomalia else rf["nazwa_klastra"],
            "czy_anomalia": czy_anomalia,
            "czy_graniczna": bool(rf["czy_graniczna"]),
            "przynaleznosci_proc": rf["przynaleznosci_proc"],
            "klastr_fcm": int(rf["klastr_id"]),
            "klastr_kmeans": int(rk["klastr_id"]),
            "klastr_dbscan": int(rdb["klastr_id"]),
        }
        if "id" in rf:
            rekord["id"] = int(rf["id"])
        przypisania_ofert.append(rekord)

    return {
        "status": "evaluated",
        "zrodlo_danych": zrodlo,
        "liczba_ofert": int(wynik_fcm["liczba_ofert"]),
        "regresja": {
            "best_model": wynik_reg["best_model"],
            "mae": wynik_reg["mae"],
            "rmse": wynik_reg["rmse"],
            "train_size": wynik_reg["train_size"],
            "test_size": wynik_reg["test_size"],
            "odfiltrowane_anomalie_train": wynik_reg["odfiltrowane_anomalie_train"],
            "modele": wynik_reg["raport_modeli"],
        },
        "klastrowanie": {
            "fcm": {
                "fpc": wynik_fcm["fpc"],
                "silhouette_score": wynik_fcm["silhouette_score"],
                "liczba_granicznych": wynik_fcm["liczba_granicznych"],
                "segmenty": wynik_fcm["segmenty"],
            },
            "kmeans": {
                "n_clusters": wynik_km["n_clusters"],
                "inertia": wynik_km["inertia"],
                "silhouette_score": wynik_km["silhouette_score"],
                "segmenty": wynik_km["segmenty"],
            },
            "dbscan": {
                "eps": wynik_db["eps"],
                "min_samples": wynik_db["min_samples"],
                "liczba_klastrow": wynik_db["liczba_klastrow"],
                "liczba_anomalii": wynik_db["liczba_anomalii"],
                "odsetek_anomalii_proc": wynik_db["odsetek_anomalii_proc"],
                "silhouette_score": wynik_db["silhouette_score"],
                "klastry": wynik_db["klastry"],
            },
        },
        "porownanie_fcm_vs_kmeans": porownanie,
        "anomalie": wynik_db["anomalie"],
        "przypisania_ofert": przypisania_ofert,
    }


if __name__ == "__main__":
    raport = przelicz_i_ocen_modele()
    reg = raport["regresja"]
    por = raport["porownanie_fcm_vs_kmeans"]
    print(
        f"Zrodlo: {raport['zrodlo_danych']} | Oferty: {raport['liczba_ofert']} | "
        f"Regresja BEST: {reg['best_model']} (MAE={reg['mae']}, RMSE={reg['rmse']})"
    )
    print(
        f"FCM vs K-Means: zgodnosc={por['zgodnosc_etykiet_proc']}% "
        f"({por['liczba_zgodnych']}/{por['liczba_ofert']}), ARI={por['adjusted_rand_index']} | "
        f"Silhouette FCM={por['metryki']['silhouette_fcm']} vs KMeans={por['metryki']['silhouette_kmeans']}"
    )
    print(f"DBSCAN anomalie (-1): {raport['klastrowanie']['dbscan']['liczba_anomalii']}")
