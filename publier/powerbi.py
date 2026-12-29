"""
Écrit les tables lues par le rapport Power BI, en CSV, à côté des fichiers du site.

    python -m publier.powerbi

Le rapport les lit à leur adresse publique : il s'ouvre sur n'importe quel poste et le bouton Actualiser suffit.
"""

import json
from pathlib import Path

from collecte.outils import dire
from modele.photographier import ouvrir_base
from publier.site import SORTIE, dernier_mois_complet

TABLES = {
    "dim_date": "SELECT jour, annee, mois, nom_mois, debut_mois, trimestre FROM dim_date ORDER BY jour",
    "dim_secteur": "SELECT code_secteur, secteur, secteur_court FROM dim_secteur ORDER BY 1",
    "dim_departement": "SELECT code_departement, departement, region FROM dim_departement ORDER BY 1",
    "fait_chutes": """SELECT mois, code_secteur, code_departement, type, nature, defaillances AS chutes
                      FROM fait_mois WHERE mois <= DATE '{fin}' ORDER BY ALL""",
    "fait_societes": "SELECT annee, code_secteur, code_departement, societes FROM fait_stock WHERE annee < year(DATE '{fin}') + 1 ORDER BY ALL",
}


def exporter(con, dossier=SORTIE / "powerbi"):
    dossier.mkdir(parents=True, exist_ok=True)
    fin = dernier_mois_complet(con)
    for nom, requete in TABLES.items():
        chemin = dossier / f"{nom}.csv"
        con.execute(f"COPY ({requete.format(fin=fin)}) TO '{chemin}' (HEADER, DELIMITER ',')")
        dire(f"{chemin.name} : {chemin.stat().st_size / 1000:.0f} ko")


def exporter_modele(bilan, dossier=SORTIE / "powerbi"):
    """La courbe et les notes du modèle, dans le même format."""
    lignes = ["part_surveillee,part_trouvee,au_hasard"] + [f"{p},{a},{p}" for p, a in bilan["gain"]]
    (dossier / "modele_gain.csv").write_text("\n".join(lignes) + "\n", encoding="utf-8")
    lignes = ["annee,chutes,auc,trouvees_dans_10_pourcent,taux_premieres"]
    lignes += [f"{a['annee']},{a['chutes']},{a['auc']:.4f},{a['dix']:.4f},{a['premieres']:.4f}" for a in bilan["annees"]]
    (dossier / "modele_annees.csv").write_text("\n".join(lignes) + "\n", encoding="utf-8")


if __name__ == "__main__":
    exporter(ouvrir_base())
    resultats = Path("resultats/modele.json")
    if resultats.exists():
        exporter_modele(json.loads(resultats.read_text(encoding="utf-8")))
