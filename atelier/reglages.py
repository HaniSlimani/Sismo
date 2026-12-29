"""Essais de réglages, jugés sur 2024 et 2025. L'année 2026 n'est pas regardée ici."""
import sys, time
import numpy as np
from sklearn.metrics import roc_auc_score
from modele.apprendre import apprendre, charger, prevoir
from modele.evaluer import attraper
ESSAIS = {
    "base": {},
    "feuilles_255": dict(reglages=dict(num_leaves=255, min_data_in_leaf=1000), tours=600),
    "feuilles_127": dict(reglages=dict(num_leaves=127, min_data_in_leaf=600), tours=600),
    "lent_1500": dict(reglages=dict(num_leaves=127, min_data_in_leaf=600, learning_rate=0.025, feature_fraction=0.5), tours=1500),
    "feuilles_31": dict(reglages=dict(num_leaves=31), tours=1000),
    "plus_de_saines": dict(part=0.35),
    "depuis_2019": dict(photos=range(2019, 2030)),
    "depuis_2021": dict(photos=range(2021, 2030)),
    "sans_covid": dict(photos=[2016, 2017, 2018, 2021, 2022, 2023, 2024]),
    "sans_departement": dict(sans=["departement"]),
    "categories_douces": dict(reglages=dict(cat_smooth=100, cat_l2=50, max_cat_threshold=16)),
}
nom = sys.argv[1]; e = ESSAIS[nom]
for annee in (2024, 2025):
    t0 = time.time()
    photos = [f"{a}-12-31" for a in e.get("photos", range(2016, 2030)) if a <= annee - 2]
    appris = charger(photos, part_saines=e.get("part", 0.12)).drop(columns=e.get("sans", []))
    m = apprendre(appris, tours=e.get("tours", 600), reglages=e.get("reglages")); n = len(appris); del appris
    juge = charger([f"{annee - 1}-12-31"]); s = prevoir(m, juge); v = juge.tombe_12m.astype(int).to_numpy()
    haut = np.argsort(-s)[:10000]
    print(f"RESULTAT {nom:20s} {annee} lignes={n} auc={roc_auc_score(v, s):.4f} 1%={attraper(v, s, .01):.2%} 5%={attraper(v, s, .05):.2%} 10%={attraper(v, s, .1):.2%} 20%={attraper(v, s, .2):.2%} premieres={v[haut].mean():.2%} attendu/vrai={s.sum() / v.sum():.2f} {time.time() - t0:.0f}s", flush=True)
    del juge
