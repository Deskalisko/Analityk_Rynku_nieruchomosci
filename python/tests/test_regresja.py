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
    NAZWY_MODELI,
    trenuj_i_zapisz_model,
    wycen_mieszkanie,
    wyciagnij_wagi_cech,
    zbuduj_pipeline_regresji,
)
from walidacja import BladWalidacjiDanych  # noqa: E402


class RegresjaTest(unittest.TestCase):
    def test_pipeline_one_hot_encoder_i_wagi_cech(self):
        oferty = wczytaj_oferty_z_json()
        pipeline = zbuduj_pipeline_regresji()

        with tempfile.TemporaryDirectory() as tmpdir:
            model_path = Path(tmpdir) / "regresja_test.joblib"
            artefakt = trenuj_i_zapisz_model(dane=oferty, model_path=model_path)

            linear_pipeline = artefakt["modele"]["LinearRegression"]["pipeline"]
            wagi = wyciagnij_wagi_cech(linear_pipeline)
            self.assertEqual(wagi, artefakt["wagi_cech"])
            self.assertIn("num__metraz", wagi)
            self.assertIn("num__liczba_pokoi", wagi)
            self.assertIn("num__czynsz", wagi)
            self.assertTrue(any(k.startswith("cat__osiedle_") for k in wagi))
            self.assertTrue(all(isinstance(v, float) for v in wagi.values()))
            self.assertIsNotNone(pipeline)

    def test_trening_liczy_mae_rmse_i_wybiera_najlepszy_model(self):
        oferty = wczytaj_oferty_z_json()

        with tempfile.TemporaryDirectory() as tmpdir:
            model_path = Path(tmpdir) / "regresja_models.joblib"
            artefakt = trenuj_i_zapisz_model(dane=oferty, model_path=model_path)

            self.assertTrue(model_path.exists())
            wczytany = joblib.load(model_path)
            self.assertIn(wczytany["best_model"], NAZWY_MODELI)
            self.assertEqual(wczytany["model_name"], wczytany["best_model"])
            self.assertLess(wczytany["train_size"], 120)
            self.assertGreater(wczytany["odfiltrowane_anomalie_train"], 0)
            self.assertEqual(wczytany["test_size"], 30)
            self.assertGreater(len(wczytany["tree_cv_wyniki"]), 0)
            self.assertIn(wczytany["best_tree_max_depth"], [3, 4, 5, 6, 8, None])

            raport = wczytany["raport_modeli"]
            for nazwa in NAZWY_MODELI:
                self.assertIn(nazwa, wczytany["modele"])
                self.assertIn(nazwa, raport)
                self.assertGreater(raport[nazwa]["mae"], 0.0)
                self.assertGreaterEqual(raport[nazwa]["rmse"], raport[nazwa]["mae"])
                self.assertLess(raport[nazwa]["mae"], 80000.0)

            oczekiwany_best = min(
                NAZWY_MODELI,
                key=lambda nazwa: (raport[nazwa]["rmse"], raport[nazwa]["mae"]),
            )
            self.assertEqual(wczytany["best_model"], oczekiwany_best)
            self.assertGreater(wczytany["wagi_cech"]["num__metraz"], 0.0)

            #domyslna wycena ze zwyciezcy + porownanie wszystkich 3 modeli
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
            self.assertEqual(wynik["best_model"], oczekiwany_best)
            self.assertEqual(set(wynik["porownanie_modeli"].keys()), set(NAZWY_MODELI))

            #wymuszenie konkretnego modelu z grupy 3 modeli
            wynik_tree = wycen_mieszkanie(
                {
                    "metraz": 55.0,
                    "liczba_pokoi": 3,
                    "czynsz": 520.0,
                    "osiedle": "Baranówka",
                    "model": "DecisionTreeRegressor",
                },
                artefakt=wczytany,
            )
            self.assertEqual(wynik_tree["model"], "DecisionTreeRegressor")
            self.assertEqual(
                wynik_tree["sugerowana_cena"],
                wynik_tree["porownanie_modeli"]["DecisionTreeRegressor"]["sugerowana_cena"],
            )

            with self.assertRaises(BladWalidacjiDanych) as ctx:
                wycen_mieszkanie(
                    {
                        "metraz": 55.0,
                        "liczba_pokoi": 3,
                        "osiedle": "Baranówka",
                        "model": "NieznanyModel",
                    },
                    artefakt=wczytany,
                )
            self.assertIn("model", ctx.exception.szczegoly)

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
        self.assertIn(data["model"], NAZWY_MODELI)
        self.assertEqual(data["best_model"], data["model"])
        self.assertIn("mae", data)
        self.assertIn("rmse", data)
        self.assertIn("wagi_cech", data)
        self.assertEqual(set(data["porownanie_modeli"].keys()), set(NAZWY_MODELI))
        self.assertGreater(data["sugerowana_cena"], 0.0)
        self.assertEqual(data["dane_wejsciowe"]["osiedle"], "Śródmieście")

        resp_rf = client.post(
            "/api/ai/predict-price",
            json={
                "metraz": 60.0,
                "liczba_pokoi": 3,
                "Osiedle_ID": 1,
                "model": "RandomForestRegressor",
            },
        )
        self.assertEqual(resp_rf.status_code, 200)
        rf_data = resp_rf.get_json()
        self.assertEqual(rf_data["model"], "RandomForestRegressor")
        self.assertGreater(rf_data["sugerowana_cena"], 0.0)

        resp_bad_model = client.post(
            "/api/ai/predict-price",
            json={
                "metraz": 60.0,
                "liczba_pokoi": 3,
                "osiedle": "Śródmieście",
                "model": "NieznanyModel",
            },
        )
        self.assertEqual(resp_bad_model.status_code, 422)
        self.assertIn("model", resp_bad_model.get_json()["details"])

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
