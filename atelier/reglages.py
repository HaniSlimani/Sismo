"""Derniers essais, sans l'indice réécrit. Jugés sur 2024 et 2025."""
import sys, time
import numpy as np
from sklearn.metrics import roc_auc_score
from modele.apprendre import apprendre, charger, prevoir
from modele.evaluer import attraper
G = lambda feuilles, mini, **x: dict(num_leaves=feuilles, min_data_in_leaf=mini) | x
ans = lambda a, b: [f"{x}-12-31" for x in range(a, b)]
ESSAIS = {
    "2021_63": dict(photos=ans(2021, 2025), reglages=G(63, 300)),
    "poids06_127": dict(photos=ans(2016, 2025), oubli=0.6, reglages=G(127, 600)),
    "poids06_63": dict(photos=ans(2016, 2025), oubli=0.6, reglages=G(63, 300)),
    "poids08_127": dict(photos=ans(2016, 2025), oubli=0.8, reglages=G(127, 600)),
    "poids04_127": dict(photos=ans(2016, 2025), oubli=0.4, reglages=G(127, 600)),
    "poids06_127_lent": dict(photos=ans(2016, 2025), oubli=0.6, reglages=G(127, 600, learning_rate=0.025, feature_fraction=0.5), tours=1200),
}
nom = sys.argv[1]; e = ESSAIS[nom]
for annee in (2024, 2025):
    t0 = time.time()
    appris = charger([j for j in e["photos"] if j <= f"{annee - 2}-12-31"], part_saines=0.12, oubli=e.get("oubli", 1.0)).drop(columns=["employeur"], errors="ignore")
    m = apprendre(appris, tours=e.get("tours", 600), reglages=e.get("reglages")); n = len(appris); del appris
    juge = charger([f"{annee - 1}-12-31"]); s = prevoir(m, juge); v = juge.tombe_12m.astype(int).to_numpy()
    haut = np.argsort(-s)[:10000]
    print(f"RESULTAT {nom:20s} {annee} lignes={n} auc={roc_auc_score(v, s):.4f} 1%={attraper(v, s, .01):.2%} 5%={attraper(v, s, .05):.2%} 10%={attraper(v, s, .1):.2%} 20%={attraper(v, s, .2):.2%} premieres={v[haut].mean():.2%} attendu/vrai={s.sum() / v.sum():.2f} {time.time() - t0:.0f}s", flush=True)
    del juge
