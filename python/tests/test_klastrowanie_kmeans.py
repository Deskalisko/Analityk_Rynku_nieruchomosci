import sys
import tempfile
import unittest
from pathlib import Path

PYTHON_DIR = Path(__file__).resolve().parents[1]
if str(PYTHON_DIR) not in sys.path:
    sys.path.insert(0, str(PYTHON_DIR))

from klastrowanie_kmeans import (  # noqa: E402
    eksperyment_liczby_klastrow_k,
    porownaj_przed_i_po_standaryzacji,
    przypisz_klaster_kmeans,
    trenuj_i_zapisz_kmeans,
    zaladuj_lub_trenuj_kmeans,
)
from preprocessing import CECHY_KLASTROWANIA, wczytaj_oferty_z_json  # noqa: E402
from walidacja import BladWalidacjiDanych  # noqa: E402


class KlastrowanieKmeansTest(unittest.TestCase):
    def setUp(self):
        self.oferty = wczytaj_oferty_z_json()
        self.tmpdir = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmpdir.cleanup)
        self.model_path = Path(self.tmpdir.name) / "kmeans_test.joblib"

    def test_trening_kmeans_k3_zapisuje_joblib_i_wyznacza_centroidy(self):
        wynik = trenuj_i_zapisz_kmeans(
            dane=self.oferty,
            model_path=self.model_path,
            zrodlo_danych="json",
        )
        self.assertTrue(self.model_path.exists())
        self.assertEqual(wynik["algorithm"], "KMeans")
        self.assertEqual(wynik["n_clusters"], 3)
        self.assertEqual(wynik["liczba_ofert"], 220)
        self.assertEqual(wynik["cechy"], list(CECHY_KLASTROWANIA))
        self.assertIsNotNone(wynik["silhouette_score"])
        self.assertGreater(wynik["silhouette_score"], 0.25)
        self.assertGreater(wynik["inertia"], 0.0)

        seg = wynik["segmenty"]
        self.assertEqual([s["nazwa"] for s in seg], ["Ekonomiczny", "Standardowy", "Premium"])
        c_eko, c_std, c_prm = (s["centroid"] for s in seg)
        self.assertLess(c_eko["cena"], c_std["cena"])
        self.assertLess(c_std["cena"], c_prm["cena"])
        self.assertLess(c_eko["cena_m2"], c_std["cena_m2"])
        self.assertLess(c_std["cena_m2"], c_prm["cena_m2"])
        self.assertGreater(c_std["metraz"], c_eko["metraz"])
        self.assertEqual(sum(s["liczba_ofert"] for s in seg), 220)

        wczytany = zaladuj_lub_trenuj_kmeans(model_path=self.model_path)
        self.assertEqual(wczytany["silhouette_score"], wynik["silhouette_score"])
        self.assertEqual(wczytany["segmenty"], wynik["segmenty"])

    def test_przypisz_klaster_kmeans_zwraca_poprawny_segment(self):
        artefakt = trenuj_i_zapisz_kmeans(
            dane=self.oferty,
            model_path=self.model_path,
            zrodlo_danych="json",
        )

        eko = przypisz_klaster_kmeans(
            {"metraz": 34, "cena": 300000, "liczba_pokoi": 1, "czynsz": 330},
            artefakt=artefakt,
        )
        self.assertEqual(eko["klastr_id"], 0)
        self.assertEqual(eko["nazwa_klastra"], "Ekonomiczny")
        self.assertGreaterEqual(eko["odleglosc_do_centroidu"], 0.0)

        bez_czynszu = przypisz_klaster_kmeans(
            {"metraz": 78, "cena": 920000, "liczba_pokoi": 3},
            artefakt=artefakt,
        )
        self.assertEqual(bez_czynszu["klastr_id"], 1)
        self.assertEqual(bez_czynszu["nazwa_klastra"], "Standardowy")

        prm = przypisz_klaster_kmeans(
            {"metraz": 60, "cena": 1750000, "liczba_pokoi": 3, "czynsz": 800},
            artefakt=artefakt,
        )
        self.assertEqual(prm["klastr_id"], 2)
        self.assertEqual(prm["nazwa_klastra"], "Premium")

        with self.assertRaises(BladWalidacjiDanych):
            przypisz_klaster_kmeans({"metraz": -5, "cena": 0, "liczba_pokoi": 2}, artefakt=artefakt)

    def test_eksperyment_liczby_klastrow_k_i_silhouette_score(self):
        wyniki = eksperyment_liczby_klastrow_k(dane=self.oferty, wartosci_k=(2, 3, 4, 5, 6))
        self.assertEqual([w["k"] for w in wyniki], [2, 3, 4, 5, 6])

        inercje = [w["inertia"] for w in wyniki]
        self.assertEqual(inercje, sorted(inercje, reverse=True))

        for wiersz in wyniki:
            self.assertIsNotNone(wiersz["silhouette_score"])
            self.assertGreaterEqual(wiersz["silhouette_score"], -1.0)
            self.assertLessEqual(wiersz["silhouette_score"], 1.0)
            self.assertEqual(sum(wiersz["liczebnosci"].values()), 220)

    def test_porownanie_przed_i_po_standaryzacji(self):
        por = porownaj_przed_i_po_standaryzacji(dane=self.oferty)
        self.assertEqual(por["liczba_ofert"], 220)
        self.assertEqual(por["n_clusters"], 3)

        sil_przed = por["przed_standaryzacja"]["silhouette_w_przestrzeni_cech"]
        sil_po = por["po_standaryzacji"]["silhouette_w_przestrzeni_cech"]
        self.assertGreaterEqual(sil_przed, -1.0)
        self.assertLessEqual(sil_przed, 1.0)
        self.assertGreaterEqual(sil_po, -1.0)
        self.assertLessEqual(sil_po, 1.0)
        self.assertGreater(
            por["przed_standaryzacja"]["inertia"],
            por["po_standaryzacji"]["inertia"] * 1000,
        )
        self.assertGreater(por["liczba_zmienionych_ofert"], 0)
        self.assertGreater(por["odsetek_zmian_klastra_proc"], 0.0)


if __name__ == "__main__":
    unittest.main()
