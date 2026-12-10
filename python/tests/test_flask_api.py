import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

PYTHON_DIR = Path(__file__).resolve().parents[1]
if str(PYTHON_DIR) not in sys.path:
    sys.path.insert(0, str(PYTHON_DIR))

from klastrowanie_dbscan import trenuj_i_zapisz_dbscan  # noqa: E402
from klastrowanie_fcm import trenuj_i_zapisz_fcm  # noqa: E402
from main import app  # noqa: E402
from preprocessing import wczytaj_oferty_z_json  # noqa: E402
from walidacja import BladWalidacjiDanych, waliduj_oferte_do_klastrowania  # noqa: E402


def _przykladowe_oferty(n: int = 8) -> list[dict]:
    oferty = []
    for i in range(n):
        oferty.append({
            "id": i + 1,
            "cena": 400000 + i * 25000,
            "metraz": 45.0 + i * 3.0,
            "liczba_pokoi": 2 if i % 2 == 0 else 3,
            "czynsz": 420.0 + i * 20.0,
            "osiedle": "Śródmieście" if i % 2 == 0 else "Baranówka",
        })
    return oferty


class FlaskApiTest(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()
        self.oryginalny_model_path = app.config.get("MODEL_PATH")
        self.oryginalny_fcm_model_path = app.config.get("FCM_MODEL_PATH")
        self.oryginalny_kmeans_model_path = app.config.get("KMEANS_MODEL_PATH")
        self.oryginalny_dbscan_model_path = app.config.get("DBSCAN_MODEL_PATH")
        self.tmpdir = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmpdir.cleanup)
        self.addCleanup(self._przywroc_model_path)

    def _przywroc_model_path(self):
        app.config["MODEL_PATH"] = self.oryginalny_model_path
        app.config["FCM_MODEL_PATH"] = self.oryginalny_fcm_model_path
        app.config["KMEANS_MODEL_PATH"] = self.oryginalny_kmeans_model_path
        app.config["DBSCAN_MODEL_PATH"] = self.oryginalny_dbscan_model_path

    def _ustaw_tymczasowy_model(self):
        app.config["MODEL_PATH"] = Path(self.tmpdir.name) / "regresja_test.joblib"
        app.config["FCM_MODEL_PATH"] = Path(self.tmpdir.name) / "fcm_test.joblib"
        app.config["KMEANS_MODEL_PATH"] = Path(self.tmpdir.name) / "kmeans_test.joblib"
        app.config["DBSCAN_MODEL_PATH"] = Path(self.tmpdir.name) / "dbscan_test.joblib"

    def test_index_i_health(self):
        resp_index = self.client.get("/")
        self.assertEqual(resp_index.status_code, 200)
        data_index = resp_index.get_json()
        self.assertEqual(data_index["status"], "online")
        self.assertIn("POST /api/ai/predict-price", data_index["endpoints"])
        self.assertIn("POST /api/ai/train-regression", data_index["endpoints"])
        self.assertIn("POST /api/ai/train-fcm", data_index["endpoints"])
        self.assertIn("POST /api/ai/predict-fcm", data_index["endpoints"])
        self.assertIn("POST /api/ai/retrain-and-evaluate", data_index["endpoints"])
        self.assertIn("POST /api/ai/train-dbscan", data_index["endpoints"])
        self.assertIn("POST /api/ai/assign-cluster", data_index["endpoints"])

        resp_health = self.client.get("/health")
        self.assertEqual(resp_health.status_code, 200)
        self.assertEqual(resp_health.get_json(), {"status": "healthy"})

        with patch("main.sprawdz_polaczenie_z_baza", return_value=True):
            resp_db_ok = self.client.get("/health?check_db=1")
            self.assertEqual(resp_db_ok.status_code, 200)
            self.assertEqual(resp_db_ok.get_json()["database"], "connected")

        with patch("main.sprawdz_polaczenie_z_baza", return_value=False):
            resp_db_fail = self.client.get("/health?check_db=1")
            self.assertEqual(resp_db_fail.status_code, 200)
            self.assertEqual(resp_db_fail.get_json()["database"], "unavailable")

    def test_globalne_bledy_404_i_405_zwracaja_json(self):
        resp_404 = self.client.get("/api/ai/nie-istnieje")
        self.assertEqual(resp_404.status_code, 404)
        self.assertTrue(resp_404.is_json)
        self.assertIn("error", resp_404.get_json())

        resp_405 = self.client.get("/api/ai/predict-price")
        self.assertEqual(resp_405.status_code, 405)
        self.assertTrue(resp_405.is_json)
        self.assertIn("error", resp_405.get_json())

    def test_predict_price_utf8_i_zagniezdzone_osiedle(self):
        resp = self.client.post(
            "/api/ai/predict-price",
            json={
                "metraz": 52.5,
                "liczba_pokoi": 2,
                "czynsz": 480.0,
                "osiedle": {"id": 1, "nazwa": "Śródmieście"},
            },
        )
        self.assertEqual(resp.status_code, 200)
        self.assertIn("charset=utf-8", resp.content_type.lower())
        surowy_tekst = resp.get_data(as_text=True)
        self.assertIn("Śródmieście", surowy_tekst)
        self.assertEqual(resp.get_json()["dane_wejsciowe"]["osiedle"], "Śródmieście")

    def test_predict_price_400_dla_pustego_blednego_lub_listy_json(self):
        resp_pusty = self.client.post("/api/ai/predict-price", data="", content_type="application/json")
        self.assertEqual(resp_pusty.status_code, 400)
        self.assertTrue(resp_pusty.is_json)

        resp_zly_json = self.client.post("/api/ai/predict-price", data="{zepsuty", content_type="application/json")
        self.assertEqual(resp_zly_json.status_code, 400)
        self.assertTrue(resp_zly_json.is_json)

        resp_zly_ct = self.client.post("/api/ai/predict-price", data='{"metraz": 50}', content_type="text/plain")
        self.assertEqual(resp_zly_ct.status_code, 400)
        self.assertTrue(resp_zly_ct.is_json)

        resp_lista = self.client.post("/api/ai/predict-price", json=[{"metraz": 50}])
        self.assertEqual(resp_lista.status_code, 400)
        self.assertTrue(resp_lista.is_json)

    def test_predict_price_422_szczegoly_bledow(self):
        resp = self.client.post(
            "/api/ai/predict-price",
            json={"metraz": 0, "liczba_pokoi": -1, "czynsz": -50},
        )
        self.assertEqual(resp.status_code, 422)
        body = resp.get_json()
        self.assertIn("error", body)
        self.assertIn("details", body)
        self.assertIn("metraz", body["details"])
        self.assertIn("liczba_pokoi", body["details"])
        self.assertIn("czynsz", body["details"])
        self.assertIn("osiedle", body["details"])

    def test_train_regression_z_payloadu_laravela(self):
        self._ustaw_tymczasowy_model()

        resp_oferty = self.client.post(
            "/api/ai/train-regression",
            json={"oferty": _przykladowe_oferty(10)},
        )
        self.assertEqual(resp_oferty.status_code, 200)
        body = resp_oferty.get_json()
        self.assertEqual(body["status"], "trained")
        self.assertEqual(body["zrodlo_danych"], "payload")
        self.assertEqual(body["liczba_ofert"], 10)
        self.assertIn(body["best_model"], ("LinearRegression", "DecisionTreeRegressor", "RandomForestRegressor"))
        self.assertGreaterEqual(body["rmse"], 0.0)
        self.assertEqual(
            set(body["modele"].keys()),
            {"LinearRegression", "DecisionTreeRegressor", "RandomForestRegressor"},
        )
        self.assertTrue(Path(app.config["MODEL_PATH"]).exists())

        ogloszenia_eloquent = [
            {
                "Cena": 420000 + i * 20000,
                "Metraz": 46 + i * 2,
                "Liczba_pokoi": 2,
                "Czynsz": 450,
                "osiedle": {"id": 2, "nazwa": "Baranówka"},
            }
            for i in range(6)
        ]
        ogloszenia_eloquent.extend([
            {
                "cena": 560000 + i * 20000,
                "metraz": 62 + i * 2,
                "liczba_pokoi": 3,
                "czynsz": 600,
                "osiedle_id": 1,
            }
            for i in range(4)
        ])

        with patch("walidacja.pobierz_mape_osiedli", return_value={"1": "Śródmieście", "2": "Baranówka"}):
            resp_eloquent = self.client.post(
                "/api/ai/train-regression",
                json={"ogloszenia": ogloszenia_eloquent},
            )
        self.assertEqual(resp_eloquent.status_code, 200)
        self.assertEqual(resp_eloquent.get_json()["zrodlo_danych"], "payload")
        self.assertEqual(resp_eloquent.get_json()["liczba_ofert"], 10)

    def test_train_regression_z_postgresa_i_bledy(self):
        self._ustaw_tymczasowy_model()

        with patch("walidacja.wczytaj_oferty_z_bazy", return_value=_przykladowe_oferty(10)) as mock_db:
            resp_pusty = self.client.post("/api/ai/train-regression", data="", content_type="application/json")
            self.assertEqual(resp_pusty.status_code, 200)
            self.assertEqual(resp_pusty.get_json()["zrodlo_danych"], "postgresql")
            mock_db.assert_called_once()

            resp_pusty_obj = self.client.post("/api/ai/train-regression", json={})
            self.assertEqual(resp_pusty_obj.status_code, 200)
            self.assertEqual(resp_pusty_obj.get_json()["zrodlo_danych"], "postgresql")

        resp_400_json = self.client.post("/api/ai/train-regression", data="{bad", content_type="application/json")
        self.assertEqual(resp_400_json.status_code, 400)

        resp_400_lista = self.client.post("/api/ai/train-regression", json=[1, 2, 3])
        self.assertEqual(resp_400_lista.status_code, 400)

        for zly_payload in (
            {"oferty": "nie-lista"},
            {"oferty": []},
            {"oferty": _przykladowe_oferty(3)},
            {"zrodlo": "nieznane"},
            {"tylko_aktywne": "tak"},
        ):
            resp_422 = self.client.post("/api/ai/train-regression", json=zly_payload)
            self.assertEqual(resp_422.status_code, 422)
            self.assertIn("details", resp_422.get_json())

        with patch("walidacja.wczytaj_oferty_z_bazy", side_effect=RuntimeError("Brak polaczenia")):
            resp_503 = self.client.post("/api/ai/train-regression", json={})
            self.assertEqual(resp_503.status_code, 503)
            self.assertTrue(resp_503.is_json)

    def test_waliduj_oferte_do_klastrowania(self):
        poprawna = waliduj_oferte_do_klastrowania({
            "Cena": "520000",
            "Metraz": 58.5,
            "Liczba_pokoi": 3,
            "Czynsz": 510,
            "osiedle": {"id": 1, "nazwa": "Śródmieście"},
        })
        self.assertEqual(poprawna, {
            "cena": 520000.0,
            "metraz": 58.5,
            "liczba_pokoi": 3,
            "czynsz": 510.0,
            "osiedle": "Śródmieście",
        })

        with self.assertRaises(BladWalidacjiDanych) as ctx:
            waliduj_oferte_do_klastrowania({
                "cena": -100,
                "metraz": 0,
                "liczba_pokoi": 2.5,
                "czynsz": -10,
            })
        self.assertIn("cena", ctx.exception.szczegoly)
        self.assertIn("metraz", ctx.exception.szczegoly)
        self.assertIn("liczba_pokoi", ctx.exception.szczegoly)
        self.assertIn("czynsz", ctx.exception.szczegoly)

    def test_413_przekroczony_limit_rozmiaru(self):
        oryginalny_limit = app.config.get("MAX_CONTENT_LENGTH")
        app.config["MAX_CONTENT_LENGTH"] = 64
        self.addCleanup(lambda: app.config.__setitem__("MAX_CONTENT_LENGTH", oryginalny_limit))

        resp = self.client.post(
            "/api/ai/predict-price",
            json={
                "metraz": 55.0,
                "liczba_pokoi": 3,
                "czynsz": 500.0,
                "osiedle": "Baranówka",
                "dodatkowy_opis": "x" * 120,
            },
        )
        self.assertEqual(resp.status_code, 413)
        self.assertTrue(resp.is_json)
        self.assertIn("error", resp.get_json())

    def test_train_regression_format_eloquent_decimal_stringi(self):
        self._ustaw_tymczasowy_model()
        oferty_eloquent = []
        for i in range(8):
            oferty_eloquent.append({
                "id": i + 1,
                "uzytkownik_id": 2,
                "spoldzielnia_id": None if i % 3 == 0 else 1,
                "osiedle_id": 2 if i % 2 == 0 else 1,
                "cena": f"{420000 + i * 22000}.00",
                "metraz": f"{48 + i * 3}.50",
                "liczba_pokoi": 2 if i % 2 == 0 else 3,
                "czynsz": None if i % 3 == 0 else f"{450 + i * 15}.00",
                "osiedle": {
                    "id": 2 if i % 2 == 0 else 1,
                    "nazwa": "Baranówka" if i % 2 == 0 else "Śródmieście",
                },
            })

        resp = self.client.post(
            "/api/ai/train-regression",
            json={"oferty": oferty_eloquent},
        )
        self.assertEqual(resp.status_code, 200)
        body = resp.get_json()
        self.assertEqual(body["status"], "trained")
        self.assertEqual(body["zrodlo_danych"], "payload")
        self.assertEqual(body["liczba_ofert"], 8)
        self.assertIn(body["best_model"], ("LinearRegression", "DecisionTreeRegressor", "RandomForestRegressor"))
        self.assertGreaterEqual(body["rmse"], 0.0)
        self.assertEqual(
            set(body["modele"].keys()),
            {"LinearRegression", "DecisionTreeRegressor", "RandomForestRegressor"},
        )

    def test_train_i_predict_fcm_kody_200_400_422(self):
        self._ustaw_tymczasowy_model()
        oferty = []
        for i in range(12):
            oferty.append({
                "id": i + 1,
                "metraz": 30.0 + i * 6.0,
                "cena": 300000 + i * 65000,
                "liczba_pokoi": 1 if i < 4 else (2 if i < 8 else 4),
                "czynsz": 310.0 + i * 55.0,
                "osiedle": "Baranówka" if i % 2 == 0 else "Śródmieście",
            })

        resp_train = self.client.post("/api/ai/train-fcm", json={"oferty": oferty})
        self.assertEqual(resp_train.status_code, 200)
        body_train = resp_train.get_json()
        self.assertEqual(body_train["status"], "trained")
        self.assertEqual(body_train["algorithm"], "FuzzyCMeans")
        self.assertEqual(len(body_train["segmenty"]), 3)
        self.assertGreater(body_train["fpc"], 0.4)

        resp_pred = self.client.post(
            "/api/ai/predict-fcm",
            json={"metraz": 90, "cena": 960000, "liczba_pokoi": 4, "czynsz": 900},
        )
        self.assertEqual(resp_pred.status_code, 200)
        body_pred = resp_pred.get_json()
        self.assertEqual(body_pred["klastr_id"], 2)
        self.assertEqual(body_pred["nazwa_klastra"], "Premium")
        self.assertAlmostEqual(sum(body_pred["przynaleznosci_proc"].values()), 100.0, delta=0.1)

        resp_400 = self.client.post("/api/ai/predict-fcm", data="", content_type="application/json")
        self.assertEqual(resp_400.status_code, 400)

        resp_422 = self.client.post("/api/ai/predict-fcm", json={"metraz": -5, "cena": 0})
        self.assertEqual(resp_422.status_code, 422)
        self.assertIn("details", resp_422.get_json())

    def test_train_dbscan_kody_200_400_422(self):
        self._ustaw_tymczasowy_model()
        oferty = []
        for i in range(12):
            oferty.append({
                "id": i + 1,
                "metraz": 48.0 + (i % 3) * 2.0,
                "cena": 460000 + (i % 3) * 15000,
                "liczba_pokoi": 2,
                "czynsz": 460.0 + (i % 3) * 15.0,
                "osiedle": "Baranówka",
            })
        oferty.append({
            "id": 99,
            "metraz": 50.0,
            "cena": 1950000.0,
            "liczba_pokoi": 2,
            "czynsz": 950.0,
            "osiedle": "Baranówka",
        })

        resp_ok = self.client.post(
            "/api/ai/train-dbscan",
            json={"oferty": oferty, "eps": 0.9, "min_samples": 4},
        )
        self.assertEqual(resp_ok.status_code, 200)
        body = resp_ok.get_json()
        self.assertEqual(body["status"], "trained")
        self.assertEqual(body["algorithm"], "DBSCAN")
        self.assertEqual(body["eps"], 0.9)
        self.assertEqual(body["min_samples"], 4)
        self.assertEqual(body["zrodlo_danych"], "payload")
        self.assertIn("silhouette_score", body)
        self.assertGreaterEqual(body["liczba_anomalii"], 1)
        self.assertTrue(Path(app.config["DBSCAN_MODEL_PATH"]).exists())

        with patch("walidacja.wczytaj_oferty_z_bazy", return_value=oferty) as mock_db:
            resp_db = self.client.post("/api/ai/train-dbscan", json={})
            self.assertEqual(resp_db.status_code, 200)
            self.assertEqual(resp_db.get_json()["zrodlo_danych"], "postgresql")
            mock_db.assert_called_once()

        resp_400 = self.client.post("/api/ai/train-dbscan", data="{bad", content_type="application/json")
        self.assertEqual(resp_400.status_code, 400)

        for zly_payload in (
            {"eps": -0.5},
            {"min_samples": 1},
            {"min_samples": 3.5},
        ):
            resp_422 = self.client.post("/api/ai/train-dbscan", json=zly_payload)
            self.assertEqual(resp_422.status_code, 422)
            self.assertIn("details", resp_422.get_json())

    def test_assign_cluster_kody_200_400_422(self):
        self._ustaw_tymczasowy_model()
        oferty = wczytaj_oferty_z_json()
        trenuj_i_zapisz_fcm(dane=oferty, model_path=app.config["FCM_MODEL_PATH"], zrodlo_danych="json")
        trenuj_i_zapisz_dbscan(dane=oferty, model_path=app.config["DBSCAN_MODEL_PATH"], zrodlo_danych="json")

        resp_std = self.client.post(
            "/api/ai/assign-cluster",
            json={"metraz": 55, "cena": 540000, "liczba_pokoi": 3, "czynsz": 520},
        )
        self.assertEqual(resp_std.status_code, 200)
        body_std = resp_std.get_json()
        self.assertFalse(body_std["czy_anomalia"])
        self.assertIn(body_std["klastr_id"], (0, 1, 2))
        self.assertIn("przynaleznosci", body_std)
        self.assertIn("przynaleznosci_proc", body_std)
        self.assertIn("fcm", body_std)
        self.assertIn("dbscan", body_std)

        resp_bez_czynszu = self.client.post(
            "/api/ai/assign-cluster",
            json={"metraz": 58, "cena": 600000, "liczba_pokoi": 3},
        )
        self.assertEqual(resp_bez_czynszu.status_code, 200)
        body_bez = resp_bez_czynszu.get_json()
        self.assertFalse(body_bez["czy_anomalia"])
        self.assertEqual(body_bez["klastr_id"], 1)

        resp_anom = self.client.post(
            "/api/ai/assign-cluster",
            json={"metraz": 55, "cena": 1950000, "liczba_pokoi": 2, "czynsz": 950},
        )
        self.assertEqual(resp_anom.status_code, 200)
        body_anom = resp_anom.get_json()
        self.assertTrue(body_anom["czy_anomalia"])
        self.assertEqual(body_anom["klastr_id"], -1)
        self.assertEqual(body_anom["nazwa_klastra"], "Anomalia rynkowa")
        self.assertEqual(body_anom["dbscan"]["klastr_id"], -1)
        self.assertIn(body_anom["fcm"]["klastr_id"], (0, 1, 2))

        resp_400 = self.client.post("/api/ai/assign-cluster", data="{bad", content_type="application/json")
        self.assertEqual(resp_400.status_code, 400)

        resp_422 = self.client.post(
            "/api/ai/assign-cluster",
            json={"metraz": -5, "cena": 0, "liczba_pokoi": 2.5},
        )
        self.assertEqual(resp_422.status_code, 422)
        self.assertIn("details", resp_422.get_json())

    def test_retrain_and_evaluate_kody_200_i_422(self):
        self._ustaw_tymczasowy_model()
        oferty = []
        for i in range(12):
            oferty.append({
                "id": i + 1,
                "metraz": 32.0 + i * 5.0,
                "cena": 310000 + i * 60000,
                "liczba_pokoi": 1 if i < 4 else (2 if i < 8 else 3),
                "czynsz": 320.0 + i * 50.0,
                "osiedle": "Baranówka" if i % 2 == 0 else "Śródmieście",
            })

        resp_ok = self.client.post("/api/ai/retrain-and-evaluate", json={"oferty": oferty})
        self.assertEqual(resp_ok.status_code, 200)
        body = resp_ok.get_json()
        self.assertEqual(body["status"], "evaluated")
        self.assertEqual(body["liczba_ofert"], 12)
        self.assertIn("regresja", body)
        self.assertIn("klastrowanie", body)
        self.assertIn("porownanie_fcm_vs_kmeans", body)
        self.assertEqual(len(body["przypisania_ofert"]), 12)

        resp_422 = self.client.post("/api/ai/retrain-and-evaluate", json={"oferty": []})
        self.assertEqual(resp_422.status_code, 422)


if __name__ == "__main__":
    unittest.main()
