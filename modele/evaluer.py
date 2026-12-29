"""
Note le modèle comme il servira : appris sur le passé, jugé sur une année qu'il n'a jamais vue.

    python -m modele.evaluer

Sorties : resultats/modele.json et resultats/repetition.json (lus par le site), resultats/etude.json (le détail).

Les réglages ont été choisis sur les années 2024 et 2025. L'année 2026 a été regardée pendant les essais, mais elle n'a pas
servi à les choisir. La seule note incontestable sera celle de 2027 : la prévision est scellée avant que l'année commence.
"""

import json
import sys
import warnings
from datetime import date, timedelta
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import KBinsDiscretizer, OneHotEncoder

from collecte.outils import dire
from modele.apprendre import CATEGORIES, apprendre, charger, indices, noter, prevoir
from modele.photographier import BASE, PHOTOS
from modele.relever import chutes_de, compter

RESULTATS = Path("resultats")
DERNIERE = (date.today() - timedelta(days=300)).year  # la dernière année à juger : on attend d'en avoir vu presque toute la fin
PREMIERE_PHOTO = 2016       # les bilans publics sont assez nombreux à partir des exercices clos en 2016
PART_SAINES = 0.12          # part des sociétés saines gardées pour apprendre
TOURS = 600                 # nombre d'arbres
OUBLI = 0.6                 # chaque année compte 0,6 fois la suivante : le passé récent ressemble plus à l'avenir
PARTS = [0.001, 0.002, 0.005, 0.01, 0.015, 0.02, 0.03, 0.04, 0.05, 0.07, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0]

# Les familles d'indices, pour mesurer ce que chacune apporte.
FAMILLES = {
    "Dépôts de comptes": ["mois_depuis_cloture", "delai_depot", "retard_inhabituel", "comptes_caches", "se_cache", "exercices_deposes"],
    "Changements publiés": ["changements_24m", "direction_24m", "direction_12m", "siege_24m", "capital_24m", "capital_baisse", "activite_24m", "nom_24m", "forme_24m",
                            "arret", "dissolution", "fusion", "mois_depuis_changement", "mois_depuis_direction", "mois_depuis_siege", "direction_vie", "siege_vie",
                            "ventes_24m", "radiations_24m", "capital_depart", "seul_associe"],
    "Établissements": ["etablissements", "fermetures_24m", "ouvertures_24m"],
    "Bilans": ["age_bilan", "bilan_complet", "resultat_cache", "ca", "resultat_net", "ebe", "autonomie", "endettement", "liquidite", "vetuste", "bfr_sur_ca",
               "couverture_interets", "caf_sur_ca", "capacite_remboursement", "marge_ebe", "resultat_sur_ca", "stocks_jours", "clients_jours", "fournisseurs_jours",
               "evolution_ca", "evolution_autonomie", "evolution_marge",
               "l_age", "l_taille", "l_fonds_propres", "l_pertes_reportees", "l_rentabilite", "l_exploitation", "l_tresorerie", "l_dettes_bancaires", "l_decouvert",
               "l_comptes_associes", "l_dettes_fournisseurs", "l_dettes_fiscales_sociales", "l_autres_dettes", "l_provisions", "l_clients", "l_interets",
               "l_couverture_un_an", "l_retard_fiscal_social", "l_delai_fournisseurs", "l_capital_mange", "l_effectif", "l_exercices_en_perte",
               "l_evolution_taille", "l_evolution_fonds_propres", "l_evolution_tresorerie", "l_evolution_produits"],
    "Climat autour": ["climat_division", "climat_metier", "climat_departement", "climat_commune", "tendance_metier", "voisines", "chutes_voisines", "chutes_voisines_3ans"],
}


def photos_avant(annee, premiere=PREMIERE_PHOTO):
    """Pour prévoir une année, on n'apprend que sur les photos dont la réponse était déjà connue."""
    return [f"{a}-12-31" for a in range(premiere, annee - 1)]


def attraper(vrai, score, part):
    """Part des chutes qui se trouvent dans le haut du classement."""
    vrai = np.asarray(vrai).astype(int)
    n = max(1, int(round(part * len(vrai))))
    return float(vrai[np.argsort(-np.asarray(score), kind="stable")[:n]].sum() / vrai.sum())


def gain(vrai, score):
    return [[0, 0]] + [[p, round(attraper(vrai, score, p), 5)] for p in PARTS]


def calibration(vrai, score, paquets=20):
    """Quand le modèle annonce 5 %, est-ce que 5 % tombent ?"""
    t = pd.DataFrame({"vrai": np.asarray(vrai).astype(int), "score": np.asarray(score)}).sort_values("score")
    # des paquets avec le même nombre de chutes attendues : le haut du classement est détaillé
    t["paquet"] = (t.score.cumsum() / t.score.sum() * paquets).clip(upper=paquets - 1e-9).astype(int)
    g = t.groupby("paquet").agg(annonce=("score", "mean"), observe=("vrai", "mean"), societes=("vrai", "size"))
    return [[round(float(x), 6) for x in ligne] for ligne in g.itertuples(index=False)]


def grille_classique(appris, juge, reponse="tombe_12m", lignes=600_000):
    """La méthode historique des banques : chaque indice est découpé en tranches, chaque tranche vaut des points."""
    t = appris.sample(min(lignes, len(appris)), random_state=7, weights=None)
    X, Y = indices(t), indices(juge)
    nombres = [c for c in X if c not in CATEGORIES]
    decoupe = KBinsDiscretizer(n_bins=10, encode="ordinal", strategy="quantile", quantile_method="averaged_inverted_cdf", subsample=200_000, random_state=7)
    vide_x, vide_y = X[nombres].isna(), Y[nombres].isna()
    medianes = X[nombres].median().fillna(0)
    warnings.filterwarnings("ignore", module="sklearn.preprocessing")  # les indices « oui ou non » n'ont pas dix tranches
    A = pd.DataFrame(decoupe.fit_transform(X[nombres].fillna(medianes)), columns=nombres, index=X.index).mask(vide_x, -1)
    B = pd.DataFrame(decoupe.transform(Y[nombres].fillna(medianes)), columns=nombres, index=Y.index).mask(vide_y, -1)
    for c in CATEGORIES:
        A[c], B[c] = X[c].astype(str), Y[c].astype(str)
    A.columns = B.columns = [str(c) for c in A.columns]
    modele = make_pipeline(OneHotEncoder(handle_unknown="ignore", min_frequency=200), LogisticRegression(C=0.3, max_iter=400))
    modele.fit(A, t[reponse].astype(int), logisticregression__sample_weight=t["poids"])
    return modele.predict_proba(B)[:, 1]


def regles_simples(juge):
    """Ce qu'on ferait sans modèle."""
    etat = np.select([juge.mois_depuis_cloture.isna() & (juge.age < 2.5), juge.mois_depuis_cloture.isna() | (juge.mois_depuis_cloture >= 24), juge.comptes_caches == 1], [1, 3, 2], 0)
    return {
        "Les sociétés sans comptes publiés d'abord": pd.Series(etat == 3).astype(float).to_numpy(),
        "Les métiers les plus touchés d'abord": juge.climat_metier.fillna(juge.climat_metier.median()).to_numpy(),
        "Les fonds propres les plus faibles d'abord": -juge.autonomie.fillna(juge.autonomie.median()).to_numpy(),
    }


def repetition(juge, score, annee, base=BASE):
    """La répétition générale : le relevé quotidien, rejoué sur une année déjà finie."""
    rangs = pd.Series(np.argsort(np.argsort(-score, kind="stable"), kind="stable") + 1, index=juge.siren)
    with duckdb.connect(str(base), read_only=True) as con:
        releves = compter(rangs, chutes_de(con, annee), pas=5)
    return {"annee": annee, "societes": len(juge), "attendu": round(float(score.sum())), "releves": releves}


def face_a_l_etat(dossier=PHOTOS, base=BASE, annee=DERNIERE):
    """
    Signaux faibles suit les entreprises de plus de 10 salariés sur 18 mois. On se met dans les mêmes conditions :
    photo du 31 mai de l'année d'avant, sociétés de 10 salariés et plus, chutes jugées jusqu'au 30 novembre.
    """
    photo = f"{annee - 1}-05-31"
    # la réponse à 18 mois des photos apprises devait être connue le jour de la photo
    appris = charger([f"{a}-12-31" for a in range(PREMIERE_PHOTO, annee - 3)], "tombe_18m", part_saines=PART_SAINES, dossier=dossier, oubli=OUBLI)
    modele = apprendre(appris, "tombe_18m", tours=TOURS)
    del appris
    juge = charger([photo], "tombe_18m", dossier=dossier)
    juge["score"] = prevoir(modele, juge)
    con = duckdb.connect(str(base), read_only=True)
    grandes = con.execute("SELECT siren FROM societes WHERE tranche_effectif IN ('11','12','21','22','31','32','41','42','51','52','53')").df().siren
    juge = juge[juge.siren.isin(set(grandes))]
    n = noter(juge.tombe_18m, juge.score, listes=(500, 1000, 2800, 5000, 10000, 20000))
    return {"photo": photo, **n, "gain": gain(juge.tombe_18m, juge.score)}


def tout(derniere=DERNIERE, dossier=PHOTOS, sortie=RESULTATS, tours=TOURS, complet=True, premiere=PREMIERE_PHOTO, part=PART_SAINES, base=BASE):
    sortie.mkdir(exist_ok=True)
    annees, etude = [], {"fait_le": str(date.today()), "tours": tours}
    for annee in range(derniere - 3, derniere + 1):
        appris = charger(photos_avant(annee, premiere), part_saines=part, dossier=dossier, oubli=OUBLI)
        modele = apprendre(appris, tours=tours)
        juge = charger([f"{annee - 1}-12-31"], dossier=dossier)
        score = prevoir(modele, juge)
        n = noter(juge.tombe_12m, score)
        n["dix"] = attraper(juge.tombe_12m, score, 0.1)
        premieres = min(10_000, len(juge) // 40)
        haut = np.argsort(-score, kind="stable")[:premieres]
        n["premieres"] = float(juge.tombe_12m.to_numpy()[haut].mean())
        annees.append({"annee": annee, **{k: n[k] for k in ("societes", "chutes", "auc", "dix", "premieres", "attendu")}})
        etude[f"annee_{annee}"] = n
        dire(f"{annee} : {n['chutes']} chutes, attendu {n['attendu']:.0f}, AUC {n['auc']:.4f}, 10 % -> {n['dix']:.1%}, premières {n['premieres']:.1%}")

    # l'année finale, regardée de près
    vrai = juge.tombe_12m.astype(int).to_numpy()
    rivaux = [{"nom": "Au hasard", "auc": 0.5, "dix": 0.1}]
    for nom, note in regles_simples(juge).items():
        rivaux.append({"nom": nom, "auc": float(roc_auc_score(vrai, note)), "dix": attraper(vrai, note + np.random.default_rng(7).random(len(note)) * 1e-9, 0.1)})
    grille = grille_classique(appris, juge)
    rivaux.append({"nom": "La grille de score classique des banques", "auc": float(roc_auc_score(vrai, grille)), "dix": attraper(vrai, grille, 0.1)})
    rivaux.append({"nom": "Le modèle de Sismo", "auc": annees[-1]["auc"], "dix": annees[-1]["dix"]})
    for r in rivaux:
        dire(f"{r['nom']} : AUC {r['auc']:.4f}, 10 % -> {r['dix']:.1%}")

    bilan = {
        "fait_le": str(date.today()), "annee": derniere, "appris": [premiere, derniere - 2], "societes": int(len(juge)), "chutes": int(vrai.sum()),
        "attendu": round(float(score.sum())), "gain": gain(vrai, score), "calibration": calibration(vrai, score), "annees": annees[1:], "rivaux": rivaux,
    }
    (sortie / "modele.json").write_text(json.dumps(bilan, ensure_ascii=False, indent=1), encoding="utf-8")
    (sortie / "repetition.json").write_text(json.dumps(repetition(juge, score, derniere, base), ensure_ascii=False), encoding="utf-8")
    if complet:
        etude["familles"] = {}
        for famille, colonnes in FAMILLES.items():
            moins = prevoir(apprendre(appris.drop(columns=[c for c in colonnes if c in appris]), tours=tours), juge)
            etude["familles"][famille] = {"auc": float(roc_auc_score(vrai, moins)), "dix": attraper(vrai, moins, 0.1)}
            dire(f"sans {famille} : AUC {etude['familles'][famille]['auc']:.4f}, 10 % -> {etude['familles'][famille]['dix']:.1%}")
        etude["indices"] = sorted(zip(modele.feature_name(), (modele.feature_importance("gain") / modele.feature_importance("gain").sum()).round(4).tolist(), strict=True), key=lambda x: -x[1])
        del appris, juge
        etude["etat"] = face_a_l_etat(dossier, base, derniere)
        dire(f"face à l'État : {json.dumps(etude['etat'])}")
    (sortie / "etude.json").write_text(json.dumps(etude, ensure_ascii=False, indent=1), encoding="utf-8")
    return bilan, etude


if __name__ == "__main__":
    tout(complet="rapide" not in sys.argv)
