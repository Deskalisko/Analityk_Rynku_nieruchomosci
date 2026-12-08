import sys
import tempfile
import unittest
from pathlib import Path

import joblib

PYTHON_DIR = Path(__file__).resolve().parents[1]
if str(PYTHON_DIR) not in sys.path:
    sys.path.insert(0, str(PYTHON_DIR))

from main import app  # noqa: E402
from preprocessing import wczytaj_oferty_z_json  # noqa: E402
from regresja import (  # noqa: E402
    trenuj_i_zapisz_model,
    wycen_mieszkanie,
    wyciagnij_wagi_cech,
    zbuduj_pipeline_regresji,
)


class RegresjaTest(unittest.TestCase):
    def test_pipeline_one_hot_encoder_i_wagi_cech(self):
        oferty = wczytaj_oferty_z_json()
        pipeline = zbuduj_pipeline_regresji()

        with tempfile.TemporaryDirectory() as tmpdir:
            model_path = Path(tmpdir) / "regresja_test.joblib"
            artefakt = trenuj_i_zapisz_model(dane=oferty, model_path=model_path)

            wagi = wyciagnij_wagi_cech(artefakt["pipeline"])
            self.assertEqual(wagi, artefakt["wagi_cech"])
            self.assertIn("num__metraz", wagi)
            self.assertIn("num__liczba_pokoi", wagi)
            self.assertIn("num__czynsz", wagi)
            self.assertTrue(any(k.startswith("cat__osiedle_") for k in wagi))
            self.assertTrue(all(isinstance(v, float) for v in wagi.values()))
            self.assertIsNotNone(pipeline)

    def test_trening_liczy_mae_i_zapisuje_joblib(self):
        oferty = wczytaj_oferty_z_json()

        with tempfile.TemporaryDirectory() as tmpdir:
            model_path = Path(tmpdir) / "regresja_linear.joblib"
            artefakt = trenuj_i_zapisz_model(dane=oferty, model_path=model_path)

            self.assertTrue(model_path.exists())
            wczytany = joblib.load(model_path)
            self.assertEqual(wczytany["model_name"], "LinearRegression")
            self.assertLess(wczytany["train_size"], 120)
            self.assertGreater(wczytany["odfiltrowane_anomalie_train"], 0)
            self.assertEqual(wczytany["test_size"], 30)
            self.assertGreater(wczytany["mae"], 0.0)
            self.assertLess(wczytany["mae"], 60000.0)
            self.assertGreater(wczytany["wagi_cech"]["num__metraz"], 0.0)

            wynik = wycen_mieszkanie(
                {
                    "metraz": 55.0,
                    "liczba_pokoi": 3,
                    "czynsz": 520.0,
                    "osiedle": "Baranówka",
                },
                artefakt=wczytany,
            )
            self.assertGreater(wynik["sugerowana_cena"], 0.0)
            self.assertAlmostEqual(wynik["cena_m2"], wynik["sugerowana_cena"] / 55.0, places=1)

    def test_endpoint_predict_price_200_i_aliasy(self):
        client = app.test_client()

        resp = client.post(
            "/api/ai/predict-price",
            json={
                "Metraz": 50.0,
                "Liczba_pokoi": 2,
                "Czynsz": 480.0,
                "osiedle": "Śródmieście",
            },
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertEqual(data["model"], "LinearRegression")
        self.assertIn("mae", data)
        self.assertIn("wagi_cech", data)
        self.assertGreater(data["sugerowana_cena"], 0.0)
        self.assertEqual(data["dane_wejsciowe"]["osiedle"], "Śródmieście")

        resp_id = client.post(
            "/api/ai/predict-price",
            json={
                "metraz": 60.0,
                "liczba_pokoi": 3,
                "Osiedle_ID": 1,
            },
        )
        self.assertEqual(resp_id.status_code, 200)
        self.assertGreater(resp_id.get_json()["sugerowana_cena"], 0.0)

    def test_endpoint_predict_price_walidacja_400_i_422(self):
        client = app.test_client()

        resp_400 = client.post("/api/ai/predict-price", data="nie-json", content_type="text/plain")
        self.assertEqual(resp_400.status_code, 400)

        resp_422 = client.post(
            "/api/ai/predict-price",
            json={
                "metraz": -10,
                "liczba_pokoi": 2.5,
                "czynsz": -1,
            },
        )
        self.assertEqual(resp_422.status_code, 422)
        body = resp_422.get_json()
        self.assertIn("details", body)
        self.assertIn("metraz", body["details"])
        self.assertIn("liczba_pokoi", body["details"])
        self.assertIn("czynsz", body["details"])
        self.assertIn("osiedle", body["details"])


if __name__ == "__main__":
    unittest.main()
