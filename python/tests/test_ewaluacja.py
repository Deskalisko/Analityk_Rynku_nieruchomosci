import sys
import tempfile
import unittest
from pathlib import Path

PYTHON_DIR = Path(__file__).resolve().parents[1]
if str(PYTHON_DIR) not in sys.path:
    sys.path.insert(0, str(PYTHON_DIR))

from ewaluacja import przelicz_i_ocen_modele
from preprocessing import wczytaj_oferty_z_json


class EwaluacjaTest(unittest.TestCase):
    def setUp(self):
        self.oferty = wczytaj_oferty_z_json()
        self.tmpdir = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmpdir.cleanup)
        tmp = Path(self.tmpdir.name)
        self.model_paths = {
            "regresja": tmp / "regresja_test.joblib",
            "fcm": tmp / "fcm_test.joblib",
            "kmeans": tmp / "kmeans_test.joblib",
            "dbscan": tmp / "dbscan_test.joblib",
        }

    def test_przelicz_i_ocen_modele_zapisuje_wszystkie_modele_i_zwraca_pelny_raport(self):
        raport = przelicz_i_ocen_modele(
            dane=self.oferty,
            model_paths=self.model_paths,
            zrodlo_danych="json",
        )

        for sciezka in self.model_paths.values():
            self.assertTrue(sciezka.exists())

        self.assertEqual(raport["status"], "evaluated")
        self.assertEqual(raport["liczba_ofert"], 220)
        self.assertIn(
            raport["regresja"]["best_model"],
            {"LinearRegression", "DecisionTreeRegressor", "RandomForestRegressor"},
        )
        self.assertGreater(raport["regresja"]["rmse"], raport["regresja"]["mae"])

        por = raport["porownanie_fcm_vs_kmeans"]
        self.assertEqual(por["liczba_ofert"], 220)
        self.assertGreater(por["zgodnosc_etykiet_proc"], 0.0)
        self.assertLess(por["zgodnosc_etykiet_proc"], 100.0)
        self.assertGreater(por["liczba_roznic"], 0)
        self.assertGreater(por["adjusted_rand_index"], 0.0)
        self.assertGreater(len(por["przyklady_roznic"]), 0)

        przypisania = raport["przypisania_ofert"]
        self.assertEqual(len(przypisania), 220)
        anomalie = [r for r in przypisania if r["klastr_id"] == -1]
        self.assertGreaterEqual(len(anomalie), 14)

    def test_porownanie_fcm_vs_kmeans_wykazuje_roznice_na_anomaliach(self):
        raport = przelicz_i_ocen_modele(
            dane=self.oferty,
            model_paths=self.model_paths,
            zrodlo_danych="json",
        )
        segmenty = raport["porownanie_fcm_vs_kmeans"]["segmenty_porownanie"]
        self.assertEqual(len(segmenty), 3)
        premium = segmenty[2]
        self.assertEqual(premium["nazwa"], "Premium")
        #w K-Means anomalie przejmuje klaster Premium, a w FCM zostaje pelna grupa Premium
        self.assertEqual(premium["kmeans_liczba_ofert"], 14)
        self.assertGreater(premium["fcm_liczba_ofert"], premium["kmeans_liczba_ofert"])


if __name__ == "__main__":
    unittest.main()
