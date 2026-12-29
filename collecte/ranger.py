"""
Rassemble les fichiers collectés : une table par sujet, seulement les sociétés, sans doublon.

    python -m collecte.ranger          tout, à partir des fichiers collectés
    python -m collecte.ranger 2026     seulement les annonces depuis 2026, le reste vient de donnees/ancien/

Entrée : donnees/bodacc/<famille>_<annee>.parquet, donnees/sirene/, donnees/bilans.parquet, donnees/liasses.parquet
Sortie : donnees/final/*.parquet
"""

import sys
from datetime import date

from collecte.outils import DOSSIER_DONNEES, ecrire_parquet, ouvrir

# Une annonce annulée ne compte pas. Une annonce rectifiée remplace la première.
TABLES = {
    # on garde toutes les procédures pour les totaux, mais le SIREN seulement pour les sociétés
    "procedures": """
        SELECT * REPLACE (CASE WHEN siren IN (SELECT siren FROM societes) THEN siren END AS siren)
        FROM read_parquet('{bodacc}/collective_*.parquet', union_by_name=true)
        QUALIFY row_number() OVER (PARTITION BY id ORDER BY date_parution) = 1
        ORDER BY siren, date_parution""",
    "comptes": """
        SELECT DISTINCT siren, date_parution, date_cloture, confidentiel, type_depot
        FROM read_parquet('{bodacc}/dpc_*.parquet', union_by_name=true)
        WHERE siren IN (SELECT siren FROM societes) AND type_avis <> 'annulation' AND date_parution IS NOT NULL
        ORDER BY siren, date_parution""",
    "changements": """
        SELECT DISTINCT * EXCLUDE (type_avis, texte)
        FROM read_parquet('{bodacc}/modification_*.parquet', union_by_name=true)
        WHERE siren IN (SELECT siren FROM societes) AND type_avis <> 'annulation' AND date_parution IS NOT NULL
        ORDER BY siren, date_parution""",
    "creations": """
        SELECT DISTINCT siren, famille, date_parution, date_debut_activite, capital, seul_associe
        FROM read_parquet('{bodacc}/creation_*.parquet', union_by_name=true)
        WHERE siren IN (SELECT siren FROM societes) AND type_avis <> 'annulation' AND date_parution IS NOT NULL
        ORDER BY siren, date_parution""",
    "radiations": """
        SELECT DISTINCT siren, type_avis, date_parution
        FROM read_parquet('{bodacc}/radiation_*.parquet', union_by_name=true)
        WHERE siren IN (SELECT siren FROM societes) AND date_parution IS NOT NULL
        ORDER BY siren, date_parution""",
    "ventes": """
        SELECT DISTINCT siren, date_parution
        FROM read_parquet('{bodacc}/vente_*.parquet', union_by_name=true)
        WHERE siren IN (SELECT siren FROM societes) AND type_avis <> 'annulation' AND date_parution IS NOT NULL
        ORDER BY siren, date_parution""",
    "bilans": "SELECT * FROM '{donnees}/bilans.parquet' WHERE siren IN (SELECT siren FROM societes) ORDER BY siren, date_cloture",
    "liasses": "SELECT * FROM '{donnees}/liasses.parquet' WHERE siren IN (SELECT siren FROM societes) ORDER BY siren, date_cloture",
    "societes": "SELECT * FROM '{donnees}/sirene/societes.parquet' ORDER BY siren",
    "periodes": "SELECT * FROM '{donnees}/sirene/periodes.parquet' ORDER BY siren, date_debut",
    "etablissements": "SELECT * FROM '{donnees}/sirene/etablissements.parquet' ORDER BY siren, nic, date_debut",
}


# table -> famille du BODACC, et les colonnes que le rangement avait retirées
ANCIENNES = {
    "procedures": ("collective", "*"),
    "comptes": ("dpc", "*, 'annonce' AS type_avis"),
    "changements": ("modification", "*, 'annonce' AS type_avis, '' AS texte"),
    "creations": ("creation", "*, 'annonce' AS type_avis"),
    "radiations": ("radiation", "*"),
    "ventes": ("vente", "*, 'annonce' AS type_avis"),
}


def reprendre(con, donnees, depuis):
    """Remet les annonces d'avant une date parmi les fichiers collectés, pour ne pas tout retélécharger chaque mois."""
    for table, (famille, colonnes) in ANCIENNES.items():
        ecrire_parquet(con, f"SELECT {colonnes} FROM '{donnees}/ancien/{table}.parquet' WHERE date_parution < DATE '{depuis}'",
                       donnees / "bodacc" / f"{famille}_ancien.parquet")


def ranger(donnees=DOSSIER_DONNEES, memoire="11GB", depuis=None):
    con = ouvrir(memoire)
    if depuis:
        reprendre(con, donnees, depuis)
    con.execute(f"CREATE TABLE societes AS SELECT siren FROM '{donnees}/sirene/societes.parquet'")
    return {nom: ecrire_parquet(con, requete.format(bodacc=donnees / "bodacc", donnees=donnees), donnees / "final" / f"{nom}.parquet")
            for nom, requete in TABLES.items()}


if __name__ == "__main__":
    ranger(depuis=date(int(sys.argv[1]), 1, 1) if len(sys.argv) > 1 else None)
