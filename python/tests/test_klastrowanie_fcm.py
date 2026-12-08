import sys
import tempfile
import unittest
from pathlib import Path

PYTHON_DIR = Path(__file__).resolve().parents[1]
if str(PYTHON_DIR) not in sys.path:
    sys.path.insert(0, str(PYTHON_DIR))

from klastrowanie_fcm import (  # noqa: E402
    porownaj_parametr_m,
    przypisz_klaster_fcm,
    trenuj_i_zapisz_fcm,
    waliduj_dane_klastrowania,
    zaladuj_lub_trenuj_fcm,
)
from preprocessing import wczytaj_oferty_z_json  # noqa: E402
from walidacja import BladWalidacjiDanych  # noqa: E402


class KlastrowanieFcmTest(unittest.TestCase):
    def setUp(self):
        self.oferty = wczytaj_oferty_z_json()
        self.tmpdir = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmpdir.cleanup)
        self.model_path = Path(self.tmpdir.name) / "fcm_test.joblib"

    def test_trening_fcm_zapisuje_joblib_i_zwraca_realistyczne_metryki(self):
        wynik_1 = trenuj_i_zapisz_fcm(dane=self.oferty, model_path=self.model_path, zrodlo_danych="json")
        self.assertTrue(self.model_path.exists())
        self.assertEqual(wynik_1["algorithm"], "FuzzyCMeans")
        self.assertEqual(wynik_1["n_clusters"], 3)
        self.assertEqual(wynik_1["liczba_ofert"], 220)
        self.assertGreater(wynik_1["fpc"], 0.45)
        self.assertLess(wynik_1["fpc"], 0.95)
        self.assertIsNotNone(wynik_1["silhouette_score"])
        self.assertGreater(wynik_1["silhouette_score"], 0.25)
        self.assertLess(wynik_1["silhouette_score"], 0.85)

        for seg in wynik_1["segmenty"]:
            self.assertGreater(seg["liczba_ofert"], 20)

        wczytany = zaladuj_lub_trenuj_fcm(model_path=self.model_path)
        self.assertEqual(wczytany["fpc"], wynik_1["fpc"])
        self.assertEqual(wczytany["segmenty"], wynik_1["segmenty"])

    def test_centroidy_rosna_monotonicznie_i_maja_realne_ceny_rzeszow(self):
        wynik = trenuj_i_zapisz_fcm(dane=self.oferty, model_path=self.model_path, zrodlo_danych="json")
        seg = wynik["segmenty"]

        self.assertEqual([s["nazwa"] for s in seg], ["Ekonomiczny", "Standardowy", "Premium"])
        c_eko, c_std, c_prm = (s["centroid"] for s in seg)

        self.assertLess(c_eko["cena"], c_std["cena"])
        self.assertLess(c_std["cena"], c_prm["cena"])
        self.assertLess(c_eko["metraz"], c_std["metraz"])
        self.assertLess(c_std["metraz"], c_prm["metraz"])
        self.assertLess(c_eko["cena_m2"], c_std["cena_m2"])
        self.assertLess(c_std["cena_m2"], c_prm["cena_m2"])
        self.assertGreaterEqual(c_std["cena_m2"] - c_eko["cena_m2"], 1000)
        self.assertGreaterEqual(c_prm["cena_m2"] - c_std["cena_m2"], 1500)

        self.assertGreater(seg[1]["liczba_ofert"], seg[0]["liczba_ofert"])
        self.assertGreater(seg[1]["liczba_ofert"], seg[2]["liczba_ofert"])

        self.assertTrue(250_000 <= c_eko["cena"] <= 450_000)
        self.assertTrue(500_000 <= c_std["cena"] <= 750_000)
        self.assertTrue(900_000 <= c_prm["cena"] <= 1_400_000)

    def test_macierz_przynaleznosci_sumuje_sie_do_jednosci_i_zgadza_z_klastr_id(self):
        wynik = trenuj_i_zapisz_fcm(dane=self.oferty, model_path=self.model_path, zrodlo_danych="json")
        przypisania = wynik["przypisania"]
        self.assertEqual(len(przypisania), 220)

        for rek in przypisania:
            vec = rek["przynaleznosci"]
            self.assertEqual(len(vec), 3)
            for v in vec:
                self.assertGreaterEqual(v, 0.0)
                self.assertLessEqual(v, 1.0)
            self.assertAlmostEqual(sum(vec), 1.0, places=3)
            max_idx = vec.index(max(vec))
            self.assertEqual(rek["klastr_id"], max_idx)

    def test_predykcja_typowych_granicznych_i_bez_czynszu(self):
        artefakt = trenuj_i_zapisz_fcm(dane=self.oferty, model_path=self.model_path, zrodlo_danych="json")

        #maly lokal
        eko = przypisz_klaster_fcm(
            {"metraz": 34, "cena": 300000, "liczba_pokoi": 1, "czynsz": 330},
            artefakt=artefakt,
        )
        self.assertEqual(eko["klastr_id"], 0)
        self.assertEqual(eko["nazwa_klastra"], "Ekonomiczny")
        self.assertGreater(eko["pewnosc"], 0.70)
        self.assertAlmostEqual(eko["cena_m2"], round(300000 / 34, 2), places=2)

        #duzy lokal
        prm = przypisz_klaster_fcm(
            {"metraz": 90, "cena": 1200000, "liczba_pokoi": 4, "czynsz": 920},
            artefakt=artefakt,
        )
        self.assertEqual(prm["klastr_id"], 2)
        self.assertEqual(prm["nazwa_klastra"], "Premium")
        self.assertGreater(prm["pewnosc"], 0.70)

        #bez czynszu
        bez_czynszu = przypisz_klaster_fcm(
            {"metraz": 60, "cena": 620000, "liczba_pokoi": 3},
            artefakt=artefakt,
        )
        self.assertEqual(bez_czynszu["klastr_id"], 1)
        self.assertEqual(bez_czynszu["nazwa_klastra"], "Standardowy")
        self.assertIsNone(bez_czynszu["dane_wejsciowe"]["czynsz"])

        #oferta graniczna
        graniczna = przypisz_klaster_fcm(
            {"metraz": 46, "cena": 450000, "liczba_pokoi": 2, "czynsz": 460},
            artefakt=artefakt,
        )
        istotne_klastry = sum(1 for u in graniczna["przynaleznosci"] if u > 0.15)
        self.assertGreaterEqual(istotne_klastry, 2)

        #test wplywu cena_m2
        tansze_55 = przypisz_klaster_fcm(
            {"metraz": 55, "cena": 460000, "liczba_pokoi": 2, "czynsz": 520},
            artefakt=artefakt,
        )
        drozsze_55 = przypisz_klaster_fcm(
            {"metraz": 55, "cena": 820000, "liczba_pokoi": 2, "czynsz": 520},
            artefakt=artefakt,
        )
        self.assertGreater(drozsze_55["przynaleznosci"][2], tansze_55["przynaleznosci"][2])

    def test_walidacja_blednych_danych_rzuca_422(self):
        with self.assertRaises(BladWalidacjiDanych) as ctx:
            waliduj_dane_klastrowania({
                "metraz": -12,
                "cena": 0,
                "liczba_pokoi": 2.5,
                "czynsz": -5,
            })
        self.assertIn("metraz", ctx.exception.szczegoly)
        self.assertIn("cena", ctx.exception.szczegoly)
        self.assertIn("liczba_pokoi", ctx.exception.szczegoly)
        self.assertIn("czynsz", ctx.exception.szczegoly)

    def test_porownaj_parametr_m(self):
        raport = porownaj_parametr_m(dane=self.oferty)
        self.assertEqual([r["m"] for r in raport], [1.5, 2.0, 2.5])
        self.assertGreater(raport[0]["fpc"], raport[1]["fpc"])
        self.assertGreater(raport[1]["fpc"], raport[2]["fpc"])


if __name__ == "__main__":
    unittest.main()
