import json
import sys
import unittest
from pathlib import Path

import numpy as np
import pandas as pd

PYTHON_DIR = Path(__file__).resolve().parents[1]
if str(PYTHON_DIR) not in sys.path:
    sys.path.insert(0, str(PYTHON_DIR))

from preprocessing import (  # noqa: E402
    CECHY_KLASTROWANIA,
    CECHY_REGRESJI_KAT,
    CECHY_REGRESJI_NUM,
    KOLUMNA_CELU,
    odfiltruj_anomalie_regresji,
    podziel_dane_regresji,
    przygotuj_dataframe,
    przygotuj_macierz_klastrowania,
    przygotuj_zbiory_regresji,
    wczytaj_oferty_z_json,
    zbuduj_preprocesor_regresji,
)


class PreprocessingTest(unittest.TestCase):
    def test_czysci_braki_i_bledne_rekordy(self):
        surowe = [
            {
                "id": 1,
                "osiedle": "Baranówka",
                "cena": "450000.00",
                "metraz": "50.5",
                "liczba_pokoi": "2",
                "czynsz": None,
                "pietro": 3,
                "rok_budowy": 2010,
            },
            {
                "id": 2,
                "osiedle": None,
                "cena": 620000,
                "metraz": 64,
                "liczba_pokoi": 3,
                "czynsz": 580,
            },
            #bledne rekordy do odrzucenia
            {"id": 3, "osiedle": "Kmity", "cena": -100, "metraz": 45, "liczba_pokoi": 2, "czynsz": 400},
            {"id": 4, "osiedle": "Kmity", "cena": 300000, "metraz": 0, "liczba_pokoi": 2, "czynsz": 400},
            {"id": 5, "osiedle": "Kmity", "cena": None, "metraz": 45, "liczba_pokoi": 2, "czynsz": 400},
        ]

        df = przygotuj_dataframe(surowe)
        self.assertEqual(len(df), 2)
        self.assertEqual(list(df["id"]), [1, 2])
        self.assertEqual(df.iloc[1]["osiedle"], "Nieznane")
        self.assertTrue(np.isnan(df.iloc[0]["czynsz"]))
        self.assertAlmostEqual(float(df.iloc[0]["metraz"]), 50.5)

    def test_podzial_80_20_jest_deterministyczny_i_rozlaczny(self):
        oferty = wczytaj_oferty_z_json()
        self.assertEqual(len(oferty), 150)

        df = przygotuj_dataframe(oferty)
        x_train_1, x_test_1, y_train_1, y_test_1 = podziel_dane_regresji(df)
        x_train_2, x_test_2, y_train_2, y_test_2 = podziel_dane_regresji(df)

        self.assertEqual(len(x_train_1), 120)
        self.assertEqual(len(x_test_1), 30)
        self.assertEqual(len(y_train_1), 120)
        self.assertEqual(len(y_test_1), 30)
        self.assertTrue(set(x_train_1.index).isdisjoint(set(x_test_1.index)))
        self.assertEqual(list(x_train_1.index), list(x_train_2.index))
        self.assertEqual(list(x_test_1.columns), CECHY_REGRESJI_NUM + CECHY_REGRESJI_KAT)
        self.assertEqual(y_train_1.name, KOLUMNA_CELU)

    def test_brak_wycieku_danych_przy_enkoderze_i_skalerze(self):
        rekordy = []
        for i in range(10):
            rekordy.append({
                "osiedle": "Śródmieście" if i % 2 == 0 else "Baranówka",
                "cena": 400000 + i * 10000,
                "metraz": 45 + i,
                "liczba_pokoi": 2,
                "czynsz": 400 + i * 10,
            })
        df = przygotuj_dataframe(rekordy)
        wynik = przygotuj_zbiory_regresji(df, skaluj_numeryczne=True)

        #Dopasowany preprocesor nie moze poznac nowej kategorii z danych spoza train
        unseen = pd.DataFrame([{
            "metraz": 60.0,
            "liczba_pokoi": 3,
            "czynsz": None,
            "osiedle": "NoweOsiedleSpozaTrain",
        }])
        transformed_unseen = wynik["preprocesor"].transform(unseen)
        self.assertEqual(transformed_unseen.shape[1], wynik["X_train_t"].shape[1])
        self.assertFalse(np.isnan(transformed_unseen).any())

        #Srednia kolumn numerycznych w train po StandardScalerze wynosi ~0
        train_num_means = wynik["X_train_t"][:, : len(CECHY_REGRESJI_NUM)].mean(axis=0)
        np.testing.assert_allclose(train_num_means, np.zeros(len(CECHY_REGRESJI_NUM)), atol=1e-9)

        #Zastosowanie preprocesora bez wycieku: test ze skrajnym czynszem nie zmienia dopasowanej mediany
        pre = zbuduj_preprocesor_regresji(skaluj_numeryczne=False)
        x_train, x_test, _, _ = podziel_dane_regresji(df)
        x_test_extreme = x_test.copy()
        x_test_extreme["czynsz"] = 999999.0
        pre.fit(x_train)
        mediana_z_train = float(pre.named_transformers_["num"].named_steps["imputer"].statistics_[2])
        self.assertLess(mediana_z_train, 1000.0)
        _ = pre.transform(x_test_extreme)
        self.assertEqual(float(pre.named_transformers_["num"].named_steps["imputer"].statistics_[2]), mediana_z_train)

    def test_przygotuj_macierz_klastrowania_standaryzuje_cechy(self):
        oferty = wczytaj_oferty_z_json()
        x_scaled, scaler, df_clean = przygotuj_macierz_klastrowania(oferty)

        self.assertEqual(x_scaled.shape, (len(df_clean), len(CECHY_KLASTROWANIA)))
        self.assertFalse(np.isnan(x_scaled).any())
        np.testing.assert_allclose(x_scaled.mean(axis=0), np.zeros(len(CECHY_KLASTROWANIA)), atol=1e-9)
        np.testing.assert_allclose(x_scaled.std(axis=0), np.ones(len(CECHY_KLASTROWANIA)), atol=1e-9)
        self.assertIsNotNone(scaler)

    def test_odfiltruj_anomalie_regresji_usuwa_skrajne_ceny_m2(self):
        oferty = wczytaj_oferty_z_json()
        df = przygotuj_dataframe(oferty)
        x_train, _, y_train, _ = podziel_dane_regresji(df)

        x_fit, y_fit, granice = odfiltruj_anomalie_regresji(x_train, y_train)
        self.assertIsNotNone(granice)
        self.assertLess(len(x_fit), len(x_train))
        self.assertGreater(len(x_fit), 100)
        cena_m2_po = y_fit / x_fit["metraz"]
        self.assertLessEqual(float(cena_m2_po.max()), granice[1])


if __name__ == "__main__":
    unittest.main()
