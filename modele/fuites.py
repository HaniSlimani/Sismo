"""
Un indice voit-il l'avenir ? Deux tests, à relancer quand on ajoute un indice.

    python -m modele.fuites

Certains fichiers sont réécrits après coup. Une photo prise aujourd'hui de décembre 2023 peut contenir une information
corrigée en 2024, parce que la société est tombée. Un tel indice a deux signatures :

1. chez les sociétés tombées, il change d'allure quand la chute devient ancienne ;
2. il aide le modèle sur les années passées, et beaucoup moins sur la dernière.

C'est comme ça que « emploie des salariés » a été retiré : 58 % des sociétés tombées en 2026 en avaient dans la photo,
contre 42 % de celles tombées en 2025 (mesuré sur un dixième des sociétés). Leur situation avait été réécrite entre-temps.
"""

import pandas as pd
from sklearn.metrics import roc_auc_score

from modele.apprendre import apprendre, charger, prevoir
from modele.evaluer import FAMILLES, OUBLI, PART_SAINES, TOURS, photos_avant
from modele.photographier import PHOTOS

ANNEES = (2024, 2025, 2026)


def allure(dossier=PHOTOS, annees=(2022, 2023, 2024, 2025)):
    """Pour chaque indice : ce qui sépare les sociétés tombées des autres, photo par photo. Un saut à la fin est suspect."""
    table = charger([f"{a}-12-31" for a in annees], part_saines=0.05, dossier=dossier)
    photo = pd.to_datetime(table.photo).dt.year
    lignes = []
    for colonne in table.select_dtypes("number").columns.difference(["siren", "poids", "tombe_12m", "tombe_18m", "categorie_juridique"]):
        rang = table[colonne].rank(pct=True)
        moyennes = rang.groupby([photo, table.tombe_12m]).mean().unstack()
        ecart = moyennes[True] - moyennes[False]
        lignes.append([colonne, *ecart.round(3), round(ecart.iloc[-1] - ecart.iloc[:-1].mean(), 3)])
    resultat = pd.DataFrame(lignes, columns=["indice", *map(str, annees), "saut"])
    return resultat.sort_values("saut", key=abs, ascending=False)


def apport(dossier=PHOTOS):
    """Ce que chaque famille ajoute au classement, année par année. Elle doit aider autant la dernière."""
    lignes = {}
    for annee in ANNEES:
        appris, juge = charger(photos_avant(annee), part_saines=PART_SAINES, dossier=dossier, oubli=OUBLI), charger([f"{annee - 1}-12-31"], dossier=dossier)
        notes = {famille: roc_auc_score(juge.tombe_12m, prevoir(apprendre(appris.drop(columns=retire), tours=TOURS), juge))
                 for famille, retire in {"aucune": [], **FAMILLES}.items()}
        for famille in FAMILLES:
            lignes.setdefault(famille, []).append(round(notes["aucune"] - notes[famille], 4))
    return pd.DataFrame(lignes, index=ANNEES).T


if __name__ == "__main__":
    print(allure().head(15).to_string(index=False))
    print(apport().to_string())
