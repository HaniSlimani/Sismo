"""
Rassemble les fichiers collectés : une table par sujet, seulement les sociétés, sans doublon.

    python -m collecte.ranger                 toutes les tables
    python -m collecte.ranger procedures      seulement celle-là

Entrée : donnees/bodacc/<famille>_<annee>.parquet, donnees/sirene/, donnees/bilans.parquet
Sortie : donnees/final/*.parquet
"""

import sys

from collecte.outils import DOSSIER_DONNEES, ecrire_parquet, ouvrir

# Une annonce annulée ne compte pas. Une annonce rectifiée remplace la première.
TABLES = {
    # on garde toutes les procédures pour les totaux, mais le SIREN seulement pour les sociétés
    "procedures": """
        SELECT * REPLACE (CASE WHEN siren IN (SELECT siren FROM societes) THEN siren END AS siren)
        FROM read_parquet('{bodacc}/collective_*.parquet')
        QUALIFY row_number() OVER (PARTITION BY id ORDER BY date_parution) = 1
        ORDER BY siren, date_parution""",
    "comptes": """
        SELECT DISTINCT siren, date_parution, date_cloture, confidentiel, type_depot
        FROM read_parquet('{bodacc}/dpc_*.parquet')
        WHERE siren IN (SELECT siren FROM societes) AND type_avis <> 'annulation' AND date_parution IS NOT NULL
        ORDER BY siren, date_parution""",
    "changements": """
        SELECT DISTINCT * EXCLUDE (type_avis, texte)
        FROM read_parquet('{bodacc}/modification_*.parquet')
        WHERE siren IN (SELECT siren FROM societes) AND type_avis <> 'annulation' AND date_parution IS NOT NULL
        ORDER BY siren, date_parution""",
    "creations": """
        SELECT DISTINCT siren, famille, date_parution, date_debut_activite, capital, seul_associe
        FROM read_parquet('{bodacc}/creation_*.parquet')
        WHERE siren IN (SELECT siren FROM societes) AND type_avis <> 'annulation' AND date_parution IS NOT NULL
        ORDER BY siren, date_parution""",
    "radiations": """
        SELECT DISTINCT siren, type_avis, date_parution
        FROM read_parquet('{bodacc}/radiation_*.parquet')
        WHERE siren IN (SELECT siren FROM societes) AND date_parution IS NOT NULL
        ORDER BY siren, date_parution""",
    "ventes": """
        SELECT DISTINCT siren, date_parution
        FROM read_parquet('{bodacc}/vente_*.parquet')
        WHERE siren IN (SELECT siren FROM societes) AND type_avis <> 'annulation' AND date_parution IS NOT NULL
        ORDER BY siren, date_parution""",
    "bilans": "SELECT * FROM '{donnees}/bilans.parquet' WHERE siren IN (SELECT siren FROM societes) ORDER BY siren, date_cloture",
    "liasses": "SELECT * FROM '{donnees}/liasses.parquet' WHERE siren IN (SELECT siren FROM societes) ORDER BY siren, date_cloture",
    "societes": "SELECT * FROM '{donnees}/sirene/societes.parquet' ORDER BY siren",
    "periodes": "SELECT * FROM '{donnees}/sirene/periodes.parquet' ORDER BY siren, date_debut",
    "etablissements": "SELECT * FROM '{donnees}/sirene/etablissements.parquet' ORDER BY siren, nic, date_debut",
}


def ranger(donnees=DOSSIER_DONNEES, memoire="11GB", tables=None):
    con = ouvrir(memoire)
    con.execute(f"CREATE TABLE societes AS SELECT siren FROM '{donnees}/sirene/societes.parquet'")
    return {nom: ecrire_parquet(con, requete.format(bodacc=donnees / "bodacc", donnees=donnees), donnees / "final" / f"{nom}.parquet")
            for nom, requete in TABLES.items() if not tables or nom in tables}


if __name__ == "__main__":
    ranger(tables=sys.argv[1:])
