import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np

PYTHON_DIR = Path(__file__).resolve().parents[1]
if str(PYTHON_DIR) not in sys.path:
    sys.path.insert(0, str(PYTHON_DIR))

from klastrowanie_dbscan import (  # noqa: E402
    DEFAULT_EPS,
    DEFAULT_MIN_SAMPLES,
    eksperyment_parametrow_dbscan,
    klasyfikuj_oferte_dbscan,
    oblicz_silhouette_bez_szumu,
    trenuj_i_zapisz_dbscan,
    uruchom_dbscan,
    wyznacz_odleglosci_k_sasiadow,
    zaladuj_lub_trenuj_dbscan,
)
from preprocessing import przygotuj_macierz_klastrowania, wczytaj_oferty_z_json  # noqa: E402
from walidacja import BladWalidacjiDanych  # noqa: E402


class KlastrowanieDbscanTest(unittest.TestCase):
    def setUp(self):
        self.oferty = wczytaj_oferty_z_json()
        self.tmpdir = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmpdir.cleanup)
        self.model_path = Path(self.tmpdir.name) / "dbscan_test.joblib"

    def test_trening_dbscan_zapisuje_joblib_i_wykrywa_anomalie(self):
        wynik = trenuj_i_zapisz_dbscan(
            dane=self.oferty,
            eps=DEFAULT_EPS,
            min_samples=DEFAULT_MIN_SAMPLES,
            model_path=self.model_path,
            zrodlo_danych="json",
        )
        self.assertTrue(self.model_path.exists())
        self.assertEqual(wynik["algorithm"], "DBSCAN")
        self.assertEqual(wynik["liczba_ofert"], 220)
        self.assertGreaterEqual(wynik["liczba_klastrow"], 2)

        przypisania = wynik["przypisania"]
        wstrzykniete = [
            r for r in przypisania
            if str(r.get("tytul", "")).startswith("Apartament premium po architekcie")
        ]
        standardowe = [
            r for r in przypisania
            if not str(r.get("tytul", "")).startswith("Apartament premium po architekcie")
        ]
        self.assertEqual(len(wstrzykniete), 14)
        wykryte_wstrzykniete = sum(1 for r in wstrzykniete if r["klastr_id"] == -1 and r["czy_anomalia"])
        self.assertGreaterEqual(wykryte_wstrzykniete, 12)

        w_klastrach_std = sum(1 for r in standardowe if r["klastr_id"] >= 0 and not r["czy_anomalia"])
        self.assertGreaterEqual(w_klastrach_std / len(standardowe), 0.90)

        wczytany = zaladuj_lub_trenuj_dbscan(model_path=self.model_path)
        self.assertEqual(wczytany["liczba_anomalii"], wynik["liczba_anomalii"])
        self.assertEqual(wczytany["core_components"].shape[1], 5)
        self.assertEqual(len(wczytany["core_components"]), len(wczytany["core_labels"]))
        self.assertNotIn(-1, set(int(x) for x in wczytany["core_labels"]))

    def test_klastry_dbscan_posortowane_rosnaco_po_cenie(self):
        wynik = trenuj_i_zapisz_dbscan(
            dane=self.oferty,
            model_path=self.model_path,
            zrodlo_danych="json",
        )
        srednie_ceny = [k["srednia_cena"] for k in wynik["klastry"]]
        self.assertEqual(srednie_ceny, sorted(srednie_ceny))
        self.assertEqual([k["klastr_id"] for k in wynik["klastry"]], list(range(len(wynik["klastry"]))))

        ceny_m2_anomalii = [a["cena_m2"] for a in wynik["anomalie"]]
        self.assertEqual(ceny_m2_anomalii, sorted(ceny_m2_anomalii, reverse=True))
        self.assertTrue(all(a["klastr_id"] == -1 and a["czy_anomalia"] for a in wynik["anomalie"]))

    def test_eksperyment_parametrow_dbscan_i_k_distance(self):
        raport = eksperyment_parametrow_dbscan(
            dane=self.oferty,
            wartosci_eps=(0.6, 0.8, 1.2),
            wartosci_min_samples=(5,),
        )
        self.assertEqual([r["eps"] for r in raport], [0.6, 0.8, 1.2])
        self.assertGreaterEqual(raport[0]["liczba_anomalii"], raport[2]["liczba_anomalii"])

        x_scaled, _, _ = przygotuj_macierz_klastrowania(self.oferty)
        kwantyle = wyznacz_odleglosci_k_sasiadow(x_scaled, k=5)
        self.assertLessEqual(kwantyle["p50"], kwantyle["p75"])
        self.assertLessEqual(kwantyle["p75"], kwantyle["p85"])
        self.assertLessEqual(kwantyle["p85"], kwantyle["p90"])
        self.assertLessEqual(kwantyle["p90"], kwantyle["p95"])
        self.assertLessEqual(kwantyle["p95"], kwantyle["max"])

    def test_walidacja_parametrow_dbscan(self):
        x_scaled, _, _ = przygotuj_macierz_klastrowania(self.oferty)
        with self.assertRaises(ValueError):
            uruchom_dbscan(x_scaled, eps=0.0, min_samples=5)
        with self.assertRaises(ValueError):
            uruchom_dbscan(x_scaled, eps=-0.5, min_samples=5)
        with self.assertRaises(ValueError):
            uruchom_dbscan(x_scaled, eps=0.8, min_samples=1)
        with self.assertRaises(ValueError):
            trenuj_i_zapisz_dbscan(dane=self.oferty, eps=0.8, min_samples=True, model_path=self.model_path)

    def test_silhouette_score_bez_szumu_i_przypadki_brzegowe(self):
        wynik = trenuj_i_zapisz_dbscan(
            dane=self.oferty,
            model_path=self.model_path,
            zrodlo_danych="json",
        )
        self.assertIsNotNone(wynik["silhouette_score"])
        self.assertGreater(wynik["silhouette_score"], 0.3)
        self.assertLess(wynik["silhouette_score"], 1.0)
        self.assertEqual(
            wynik["liczba_punktow_do_silhouette"],
            220 - wynik["liczba_anomalii"],
        )

        raport = eksperyment_parametrow_dbscan(
            dane=self.oferty,
            wartosci_eps=(0.8, 1.0),
            wartosci_min_samples=(5,),
        )
        for wiersz in raport:
            self.assertIn("silhouette_score", wiersz)
            self.assertIsNotNone(wiersz["silhouette_score"])

        x_male = np.array([[0.0, 0.0], [0.1, 0.1], [2.0, 2.0], [2.1, 2.1]])
        self.assertIsNone(oblicz_silhouette_bez_szumu(x_male, np.array([-1, -1, -1, -1])))
        self.assertIsNone(oblicz_silhouette_bez_szumu(x_male, np.array([0, 0, 0, -1])))

    def test_klasyfikuj_oferte_dbscan_standardowa_bez_czynszu_i_anomalia(self):
        artefakt = trenuj_i_zapisz_dbscan(
            dane=self.oferty,
            model_path=self.model_path,
            zrodlo_danych="json",
        )

        std = klasyfikuj_oferte_dbscan(
            {"metraz": 55, "cena": 540000, "liczba_pokoi": 3, "czynsz": 520},
            artefakt=artefakt,
        )
        self.assertFalse(std["czy_anomalia"])
        self.assertGreaterEqual(std["klastr_id"], 0)
        self.assertLessEqual(std["odleglosc_do_rdzenia"], std["eps"])

        bez_czynszu = klasyfikuj_oferte_dbscan(
            {"metraz": 50, "cena": 460000, "liczba_pokoi": 2},
            artefakt=artefakt,
        )
        self.assertFalse(bez_czynszu["czy_anomalia"])
        self.assertGreaterEqual(bez_czynszu["klastr_id"], 0)
        self.assertIsNone(bez_czynszu["dane_wejsciowe"]["czynsz"])

        anomalia = klasyfikuj_oferte_dbscan(
            {"metraz": 55, "cena": 1950000, "liczba_pokoi": 2, "czynsz": 950},
            artefakt=artefakt,
        )
        self.assertTrue(anomalia["czy_anomalia"])
        self.assertEqual(anomalia["klastr_id"], -1)
        self.assertGreater(anomalia["odleglosc_do_rdzenia"], anomalia["eps"])

        with self.assertRaises(BladWalidacjiDanych):
            klasyfikuj_oferte_dbscan({"metraz": -10, "cena": 0}, artefakt=artefakt)


if __name__ == "__main__":
    unittest.main()
