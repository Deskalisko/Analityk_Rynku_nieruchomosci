"""Mikroserwis AI i analityki (Flask) dla systemu Analityk Rynku Nieruchomosci."""
import os
import sys

from flask import Flask, jsonify, request
from werkzeug.exceptions import BadRequest, InternalServerError, MethodNotAllowed, NotFound, RequestEntityTooLarge

from ewaluacja import przelicz_i_ocen_modele
from klastrowanie_dbscan import (
    DEFAULT_DBSCAN_MODEL_PATH,
    DEFAULT_EPS,
    DEFAULT_MIN_SAMPLES,
    klasyfikuj_oferte_dbscan,
    trenuj_i_zapisz_dbscan,
)
from klastrowanie_fcm import DEFAULT_FCM_MODEL_PATH, przypisz_klaster_fcm, trenuj_i_zapisz_fcm
from klastrowanie_kmeans import DEFAULT_KMEANS_MODEL_PATH
from regresja import DEFAULT_MODEL_PATH, trenuj_i_zapisz_model, wycen_mieszkanie
from walidacja import (
    BladBazyDanych,
    BladWalidacjiDanych,
    BladZadaniaJSON,
    parsuj_liczbe,
    pobierz_json_payload,
    pobierz_wartosc_pola,
    sprawdz_polaczenie_z_baza,
    zaladuj_oferty_do_trenowania,
)

app = Flask(__name__)
app.json.ensure_ascii = False
app.json.sort_keys = False
app.json.mimetype = "application/json; charset=utf-8"
app.config.setdefault("MODEL_PATH", DEFAULT_MODEL_PATH)
app.config.setdefault("FCM_MODEL_PATH", DEFAULT_FCM_MODEL_PATH)
app.config.setdefault("KMEANS_MODEL_PATH", DEFAULT_KMEANS_MODEL_PATH)
app.config.setdefault("DBSCAN_MODEL_PATH", DEFAULT_DBSCAN_MODEL_PATH)
app.config.setdefault("MAX_CONTENT_LENGTH", 10 * 1024 * 1024)


@app.errorhandler(BladZadaniaJSON)
def obsluz_blad_zadania_json(err: BladZadaniaJSON):
    """Zwraca HTTP 400 przy niepoprawnym lub brakujacym obiekcie JSON."""
    odpowiedz = {"error": err.komunikat}
    if err.szczegoly:
        odpowiedz["details"] = err.szczegoly
    return jsonify(odpowiedz), 400


@app.errorhandler(BladWalidacjiDanych)
def obsluz_blad_walidacji(err: BladWalidacjiDanych):
    """Zwraca HTTP 422 przy bledach walidacji pol wejsciowych."""
    return jsonify({
        "error": err.komunikat,
        "details": err.szczegoly,
    }), 422


@app.errorhandler(BladBazyDanych)
def obsluz_blad_bazy(err: BladBazyDanych):
    """Zwraca HTTP 503 przy braku polaczenia z baza PostgreSQL."""
    return jsonify({
        "error": "Blad polaczenia z baza danych PostgreSQL.",
        "details": str(err),
    }), 503


@app.errorhandler(BadRequest)
def obsluz_bad_request(_err: BadRequest):
    return jsonify({"error": "Niepoprawne zadanie HTTP."}), 400


@app.errorhandler(NotFound)
def obsluz_not_found(_err: NotFound):
    return jsonify({"error": "Nie znaleziono zasobu."}), 404


@app.errorhandler(MethodNotAllowed)
def obsluz_method_not_allowed(_err: MethodNotAllowed):
    return jsonify({"error": "Niedozwolona metoda HTTP."}), 405


@app.errorhandler(RequestEntityTooLarge)
def obsluz_request_too_large(_err: RequestEntityTooLarge):
    return jsonify({"error": "Przekroczono maksymalny rozmiar zadania."}), 413


@app.errorhandler(InternalServerError)
def obsluz_internal_error(_err: InternalServerError):
    return jsonify({"error": "Wewnetrzny blad serwera AI."}), 500


@app.route("/", methods=["GET"])
def index():
    """Informacje podstawowe o serwisie i dostepnych endpointach."""
    return jsonify({
        "status": "online",
        "service": "AI & Analytics Service",
        "python_version": sys.version,
        "endpoints": [
            "GET /",
            "GET /health",
            "POST /api/ai/predict-price",
            "POST /api/ai/train-regression",
            "POST /api/ai/train-fcm",
            "POST /api/ai/predict-fcm",
            "POST /api/ai/train-dbscan",
            "POST /api/ai/assign-cluster",
            "POST /api/ai/retrain-and-evaluate",
        ],
    }), 200


@app.route("/health", methods=["GET"])
def health():
    """Endpoint healthcheck z opcjonalnym sprawdzeniem polaczenia z PostgreSQL."""
    odpowiedz = {"status": "healthy"}
    check_db = request.args.get("check_db", "").strip().lower()
    if check_db in ("1", "true", "yes"):
        odpowiedz["database"] = "connected" if sprawdz_polaczenie_z_baza() else "unavailable"
    return jsonify(odpowiedz), 200


@app.route("/api/ai/predict-price", methods=["POST"])
def predict_price():
    """Wycena pojedynczego mieszkania na podstawie przekazanego obiektu JSON."""
    payload = pobierz_json_payload(wymagany=True)
    wynik = wycen_mieszkanie(payload, model_path=app.config["MODEL_PATH"])
    return jsonify(wynik), 200


@app.route("/api/ai/train-regression", methods=["POST"])
def train_regression():
    """Trenuje model regresji z ofert z PostgreSQL lub z payloadu JSON od Laravela."""
    payload = pobierz_json_payload(wymagany=False)
    oferty, zrodlo = zaladuj_oferty_do_trenowania(payload=payload)
    artefakt = trenuj_i_zapisz_model(
        dane=oferty,
        model_path=app.config["MODEL_PATH"],
        zrodlo_danych=zrodlo,
    )
    return jsonify({
        "status": "trained",
        "model": artefakt["model_name"],
        "best_model": artefakt["best_model"],
        "mae": artefakt["mae"],
        "rmse": artefakt["rmse"],
        "mae_z_anomaliami": artefakt.get("mae_z_anomaliami"),
        "rmse_z_anomaliami": artefakt.get("rmse_z_anomaliami"),
        "odfiltrowane_anomalie_train": artefakt.get("odfiltrowane_anomalie_train", 0),
        "best_tree_max_depth": artefakt.get("best_tree_max_depth"),
        "tree_cv_wyniki": artefakt.get("tree_cv_wyniki", []),
        "modele": artefakt.get("raport_modeli", {}),
        "train_size": artefakt["train_size"],
        "test_size": artefakt["test_size"],
        "liczba_ofert": len(oferty),
        "zrodlo_danych": artefakt["zrodlo_danych"],
        "wagi_cech": artefakt["wagi_cech"],
    }), 200


@app.route("/api/ai/train-fcm", methods=["POST"])
def train_fcm():
    """Trenuje model Fuzzy C-Means na ofertach z PostgreSQL lub z payloadu JSON."""
    payload = pobierz_json_payload(wymagany=False)
    oferty, zrodlo = zaladuj_oferty_do_trenowania(payload=payload)
    artefakt = trenuj_i_zapisz_fcm(
        dane=oferty,
        model_path=app.config["FCM_MODEL_PATH"],
        zrodlo_danych=zrodlo,
    )
    return jsonify({
        "status": "trained",
        "algorithm": artefakt["algorithm"],
        "n_clusters": artefakt["n_clusters"],
        "m": artefakt["m"],
        "fpc": artefakt["fpc"],
        "silhouette_score": artefakt["silhouette_score"],
        "liczba_ofert": artefakt["liczba_ofert"],
        "liczba_granicznych": artefakt["liczba_granicznych"],
        "zrodlo_danych": artefakt["zrodlo_danych"],
        "segmenty": artefakt["segmenty"],
        "przyklady_graniczne": artefakt["przyklady_graniczne"],
    }), 200


@app.route("/api/ai/predict-fcm", methods=["POST"])
def predict_fcm():
    """Przypisuje pojedyncze mieszkanie do klastra FCM i zwraca rozklad przynaleznosci."""
    payload = pobierz_json_payload(wymagany=True)
    wynik = przypisz_klaster_fcm(payload, model_path=app.config["FCM_MODEL_PATH"])
    return jsonify(wynik), 200


@app.route("/api/ai/train-dbscan", methods=["POST"])
def train_dbscan():
    """Trenuje model DBSCAN na ofertach z PostgreSQL lub z payloadu JSON i wykrywa anomalie (-1)."""
    payload = pobierz_json_payload(wymagany=False)
    bledy: dict[str, str] = {}

    raw_eps = pobierz_wartosc_pola(payload, "eps")
    eps = DEFAULT_EPS
    if raw_eps is not None and raw_eps != "":
        parsowane_eps = parsuj_liczbe(raw_eps, "eps", bledy, min_val=0.0, ostro_wieksza=True)
        if parsowane_eps is not None:
            eps = float(parsowane_eps)

    raw_min_samples = pobierz_wartosc_pola(payload, "min_samples")
    min_samples = DEFAULT_MIN_SAMPLES
    if raw_min_samples is not None and raw_min_samples != "":
        parsowane_ms = parsuj_liczbe(raw_min_samples, "min_samples", bledy, min_val=2.0, ostro_wieksza=False)
        if parsowane_ms is not None:
            if not parsowane_ms.is_integer():
                bledy["min_samples"] = "Pole 'min_samples' musi byc liczba calkowita."
            else:
                min_samples = int(parsowane_ms)

    if bledy:
        raise BladWalidacjiDanych(bledy)

    oferty, zrodlo = zaladuj_oferty_do_trenowania(
        payload=payload,
        min_rekordow=max(min_samples + 1, 5),
    )
    artefakt = trenuj_i_zapisz_dbscan(
        dane=oferty,
        eps=eps,
        min_samples=min_samples,
        model_path=app.config["DBSCAN_MODEL_PATH"],
        zrodlo_danych=zrodlo,
    )
    return jsonify({
        "status": "trained",
        "algorithm": artefakt["algorithm"],
        "eps": artefakt["eps"],
        "min_samples": artefakt["min_samples"],
        "liczba_ofert": artefakt["liczba_ofert"],
        "liczba_klastrow": artefakt["liczba_klastrow"],
        "liczba_anomalii": artefakt["liczba_anomalii"],
        "odsetek_anomalii_proc": artefakt["odsetek_anomalii_proc"],
        "zrodlo_danych": artefakt["zrodlo_danych"],
        "k_distance_kwantyle": artefakt["k_distance_kwantyle"],
        "silhouette_score": artefakt["silhouette_score"],
        "liczba_punktow_do_silhouette": artefakt["liczba_punktow_do_silhouette"],
        "klastry": artefakt["klastry"],
        "anomalie": artefakt["anomalie"],
    }), 200


@app.route("/api/ai/assign-cluster", methods=["POST"])
def assign_cluster():
    """Klasyfikuje pojedyncza oferte do segmentu FCM oraz sprawdza anomalie w DBSCAN."""
    payload = pobierz_json_payload(wymagany=True)
    wynik_fcm = przypisz_klaster_fcm(payload, model_path=app.config["FCM_MODEL_PATH"])
    wynik_dbscan = klasyfikuj_oferte_dbscan(payload, model_path=app.config["DBSCAN_MODEL_PATH"])

    czy_anomalia = bool(wynik_dbscan["czy_anomalia"])
    return jsonify({
        "klastr_id": -1 if czy_anomalia else wynik_fcm["klastr_id"],
        "nazwa_klastra": "Anomalia rynkowa" if czy_anomalia else wynik_fcm["nazwa_klastra"],
        "czy_anomalia": czy_anomalia,
        "czy_graniczna": wynik_fcm["czy_graniczna"],
        "pewnosc_fcm": wynik_fcm["pewnosc"],
        "przynaleznosci": wynik_fcm["przynaleznosci"],
        "przynaleznosci_proc": wynik_fcm["przynaleznosci_proc"],
        "cena_m2": wynik_fcm["cena_m2"],
        "fcm": {
            "klastr_id": wynik_fcm["klastr_id"],
            "nazwa_klastra": wynik_fcm["nazwa_klastra"],
            "przynaleznosci": wynik_fcm["przynaleznosci"],
            "przynaleznosci_proc": wynik_fcm["przynaleznosci_proc"],
            "pewnosc": wynik_fcm["pewnosc"],
            "czy_graniczna": wynik_fcm["czy_graniczna"],
        },
        "dbscan": {
            "klastr_id": wynik_dbscan["klastr_id"],
            "czy_anomalia": czy_anomalia,
            "odleglosc_do_rdzenia": wynik_dbscan["odleglosc_do_rdzenia"],
            "eps": wynik_dbscan["eps"],
            "silhouette_score": wynik_dbscan["silhouette_score"],
        },
        "dane_wejsciowe": wynik_fcm["dane_wejsciowe"],
    }), 200


@app.route("/api/ai/retrain-and-evaluate", methods=["POST"])
def retrain_and_evaluate():
    """Przelicza od nowa regresje i klastrowanie (FCM, K-Means, DBSCAN) oraz zwraca raport."""
    payload = pobierz_json_payload(wymagany=False)
    oferty, zrodlo = zaladuj_oferty_do_trenowania(payload=payload)
    raport = przelicz_i_ocen_modele(
        dane=oferty,
        model_paths={
            "regresja": app.config["MODEL_PATH"],
            "fcm": app.config["FCM_MODEL_PATH"],
            "kmeans": app.config["KMEANS_MODEL_PATH"],
            "dbscan": app.config["DBSCAN_MODEL_PATH"],
        },
        zrodlo_danych=zrodlo,
    )
    return jsonify(raport), 200


if __name__ == "__main__":
    host = os.getenv("FLASK_HOST", "0.0.0.0")
    port = int(os.getenv("FLASK_PORT", "5000"))
    debug = os.getenv("FLASK_DEBUG", "1").lower() in ("1", "true", "yes")
    app.run(host=host, port=port, debug=debug)
