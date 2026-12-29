"""
Le modèle : ce qu'il regarde, comment il apprend, comment on le note.

Chaque exemple est une société sur une photo de fin d'année. La réponse : est-elle tombée dans les 12 mois ?
On apprend toujours sur des années passées et on note sur une année que le modèle n'a jamais vue.
"""

from pathlib import Path

import duckdb
import lightgbm as lgb
import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score, roc_auc_score

from modele.photographier import PHOTOS

CATEGORIES = ["categorie_juridique", "division", "departement"]
PAS_DES_INDICES = ["siren", "photo", "naf", "date_jugement", "tombe_12m", "tombe_18m", "poids"]

REGLAGES = {
    "objective": "binary",
    "learning_rate": 0.05,
    "num_leaves": 127,
    "min_data_in_leaf": 600,
    "feature_fraction": 0.7,
    "bagging_fraction": 0.8,
    "bagging_freq": 1,
    "lambda_l2": 5.0,
    "verbosity": -1,
    "seed": 7,
    "deterministic": True,
    "force_row_wise": True,
}


def charger(jours, reponse="tombe_12m", part_saines=1.0, dossier=PHOTOS, oubli=1.0):
    """
    Charge des photos. Pour apprendre, on peut ne garder qu'une partie des sociétés saines :
    elles sont 70 fois plus nombreuses. Celles qui restent comptent alors plus, pour ne pas fausser les probabilités.
    oubli : ce que vaut une photo par rapport à la suivante. À 0,6, celle d'il y a trois ans compte cinq fois moins que la dernière.
    """
    fichiers = ", ".join(f"'{Path(dossier) / f'photo_{jour}.parquet'}'" for jour in jours)
    colonnes = duckdb.sql(f"DESCRIBE SELECT * FROM read_parquet([{fichiers}], union_by_name=true)").fetchall()
    # quatre octets par nombre suffisent, et la mémoire tient
    nombres = [nom for nom, genre, *_ in colonnes if nom not in PAS_DES_INDICES + CATEGORIES and genre != "VARCHAR"]
    autres = [nom for nom, *_ in colonnes if nom not in nombres]
    seuil = int(part_saines * 1000)
    return duckdb.sql(f"""
        SELECT {", ".join(autres)}, {", ".join(f"{n}::FLOAT AS {n}" for n in nombres)},
               ((CASE WHEN {reponse} THEN 1.0 ELSE 1000.0 / {seuil} END) * {oubli} ^ ({max(jours)[:4]} - year(photo)))::FLOAT AS poids
        FROM read_parquet([{fichiers}], union_by_name=true)
        WHERE {reponse} OR hash(siren, photo) % 1000 < {seuil}
        ORDER BY photo, siren
    """).df()


def indices(table, categories=None):
    """Sépare les indices de la réponse et prépare les colonnes à catégories."""
    X = table.drop(columns=[c for c in PAS_DES_INDICES if c in table])
    for colonne in CATEGORIES:
        if colonne in X:
            X[colonne] = pd.Categorical(X[colonne].astype("string"), categories=categories[colonne] if categories else None)
    return X


def apprendre(table, reponse="tombe_12m", tours=600, reglages=None):
    X = indices(table)
    donnees = lgb.Dataset(X, table[reponse].astype(int), weight=table["poids"], free_raw_data=False)
    modele = lgb.train(REGLAGES | (reglages or {}), donnees, num_boost_round=tours)
    modele.categories_apprises = {c: list(X[c].cat.categories) for c in CATEGORIES if c in X}
    return modele


def prevoir(modele, table):
    return modele.predict(indices(table[modele.feature_name()], modele.categories_apprises))


def noter(vrai, score, listes=(1000, 5000, 10000, 50000)):
    """
    Trois façons de noter :
    - classement (AUC) : une société qui va tomber est-elle mieux classée qu'une société saine ? 0,5 = hasard
    - précision moyenne : plus dure, elle ne regarde que le haut de la liste
    - listes : si on surveille les n sociétés les plus à risque, combien tombent vraiment, et quelle part des chutes attrape-t-on ?
    """
    vrai = np.asarray(vrai).astype(int)
    score = np.asarray(score)
    ordre = np.argsort(-score, kind="stable")
    total = vrai.sum()
    notes = {
        "societes": int(len(vrai)), "chutes": int(total), "taux": float(vrai.mean()),
        "auc": float(roc_auc_score(vrai, score)), "precision_moyenne": float(average_precision_score(vrai, score)),
        "attendu": float(score.sum()),
    }
    for n in listes:
        if n <= len(vrai):
            touches = int(vrai[ordre[:n]].sum())
            notes[f"top_{n}"] = {"touches": touches, "precision": touches / n, "part_des_chutes": touches / total, "fois_le_hasard": touches / n / vrai.mean()}
    return notes
