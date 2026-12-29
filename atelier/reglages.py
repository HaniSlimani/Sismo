"""Le modèle est-il trop sûr de lui ? On compare ce qu'il annonce à ce qui arrive, avec et sans correction apprise l'année d'avant."""
import sys, time
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from modele.apprendre import apprendre, charger, prevoir
from modele.evaluer import attraper
G = lambda feuilles, mini, **x: dict(num_leaves=feuilles, min_data_in_leaf=mini) | x
R = {"127": (G(127, 600), 600), "63": (G(63, 600), 400), "31": (G(31, 1000), 500)}[sys.argv[1]]
logit = lambda p: np.log(p / (1 - p)).reshape(-1, 1)
avant = None
for annee in (2023, 2024, 2025, 2026):
    t0 = time.time()
    appris = charger([f"{a}-12-31" for a in range(2016, annee - 1)], part_saines=0.12, oubli=0.6).drop(columns=["employeur"], errors="ignore")
    m = apprendre(appris, tours=R[1], reglages=R[0]); del appris
    juge = charger([f"{annee - 1}-12-31"]); s = np.clip(prevoir(m, juge), 1e-7, 1 - 1e-7); v = juge.tombe_12m.astype(int).to_numpy(); del juge
    o = np.sort(s)[::-1]; n = round(len(s) * .1)
    ligne = f"RESULTAT {sys.argv[1]} {annee} auc={roc_auc_score(v, s):.4f} vrai={v.sum()} attendu={s.sum():.0f} | 10%: vrai={attraper(v, s, .1):.1%} attendu={o[:n].sum() / s.sum():.1%} | 10000 premieres: vrai={v[np.argsort(-s)[:10000]].mean():.1%} attendu={o[:10000].mean():.1%}"
    if avant is not None:
        c = avant.predict_proba(logit(s))[:, 1]; oc = np.sort(c)[::-1]
        ligne += f" | corrige: total={c.sum():.0f} 10%={oc[:n].sum() / c.sum():.1%} premieres={oc[:10000].mean():.1%} pente={avant.coef_[0][0]:.2f}"
    avant = LogisticRegression(C=1e6, max_iter=200).fit(logit(s), v)
    print(ligne, f"{time.time() - t0:.0f}s", flush=True)
