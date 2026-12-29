"""Essais de réglages, jugés sur 2024 et 2025. L'année 2026 n'est pas regardée ici."""
import sys, time
import numpy as np
from sklearn.metrics import roc_auc_score
from modele.apprendre import apprendre, charger, prevoir
from modele.evaluer import attraper
NEUFS = ["mois_depuis_direction", "mois_depuis_siege", "direction_vie", "siege_vie", "tendance_metier", "chutes_voisines_3ans"]
G = lambda feuilles, mini, **x: dict(num_leaves=feuilles, min_data_in_leaf=mini) | x
ans = lambda a, b: [f"{x}-12-31" for x in range(a, b)]
demi = lambda a, b: [f"{x}-{j}" for x in range(a, b) for j in ("06-30", "12-31")]
ESSAIS = {
    "2021_63": dict(photos=ans(2021, 2025)),
    "2021_63_sans_neufs": dict(photos=ans(2021, 2025), sans=NEUFS),
    "2021_127": dict(photos=ans(2021, 2025), reglages=G(127, 400)),
    "demi_127": dict(photos=demi(2021, 2025), reglages=G(127, 600)),
    "demi_255_lent": dict(photos=demi(2021, 2025), reglages=G(255, 800, learning_rate=0.025, feature_fraction=0.5), tours=1200),
    "poids_127": dict(photos=ans(2016, 2025), oubli=0.6, reglages=G(127, 600)),
    "demi_poids_127": dict(photos=demi(2018, 2025), oubli=0.6, reglages=G(127, 600)),
    "demi_poids_255": dict(photos=demi(2018, 2025), oubli=0.6, reglages=G(255, 1000, learning_rate=0.03, feature_fraction=0.5), tours=1000),
    "demi_127_saines": dict(photos=demi(2021, 2025), reglages=G(127, 600), part=0.3),
}
nom = sys.argv[1]; e = ESSAIS[nom]
for annee in (2024, 2025):
    t0 = time.time()
    photos = [j for j in e["photos"] if j <= f"{annee - 2}-12-31"]
    appris = charger(photos, part_saines=e.get("part", 0.12)).drop(columns=e.get("sans", []))
    if "oubli" in e: appris["poids"] *= e["oubli"] ** (annee - 2 - appris.photo.astype("datetime64[ns]").dt.year.clip(upper=annee - 2))
    m = apprendre(appris, tours=e.get("tours", 600), reglages=e.get("reglages")); n = len(appris); del appris
    juge = charger([f"{annee - 1}-12-31"]); s = prevoir(m, juge); v = juge.tombe_12m.astype(int).to_numpy()
    haut = np.argsort(-s)[:10000]
    print(f"RESULTAT {nom:20s} {annee} lignes={n} auc={roc_auc_score(v, s):.4f} 1%={attraper(v, s, .01):.2%} 5%={attraper(v, s, .05):.2%} 10%={attraper(v, s, .1):.2%} 20%={attraper(v, s, .2):.2%} premieres={v[haut].mean():.2%} attendu/vrai={s.sum() / v.sum():.2f} {time.time() - t0:.0f}s", flush=True)
    del juge
