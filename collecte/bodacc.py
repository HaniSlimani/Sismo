"""
Collecte des annonces du BODACC, le journal officiel des entreprises.

    python -m collecte.bodacc 2015                    toute une année
    python -m collecte.bodacc 2026 collective dpc     seulement certaines familles

Les annonces sont prises mois par mois, nettoyées en SQL (dossier sql/), puis rangées dans
donnees/bodacc/<famille>_<annee>.parquet. Aucun nom de personne n'est gardé.
"""

import sys
from datetime import date
from pathlib import Path

from collecte.outils import DOSSIER_DONNEES, DOSSIER_SQL, dire, ecrire_parquet, mois_de, ouvrir, telecharger

ADRESSE = "https://bodacc-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/annonces-commerciales/exports/parquet"
COMMUN = "id,parution,dateparution,typeavis,familleavis,numerodepartement,registre"

# famille -> (noms dans le BODACC, colonnes en plus)
FAMILLES = {
    "collective": (["collective"], "listepersonnes,jugement"),
    "dpc": (["dpc"], "depot"),
    "modification": (["modification"], "modificationsgenerales"),
    "creation": (["creation", "immatriculation"], "acte,listepersonnes"),
    "radiation": (["radiation"], "radiationaurcs"),
    "vente": (["vente"], "acte"),
}


def collecter(famille, debut, fin, chemin):
    """Télécharge les annonces d'une famille entre deux dates (la fin n'est pas comprise)."""
    noms, colonnes = FAMILLES[famille]
    choix = " or ".join(f'familleavis="{nom}"' for nom in noms)
    params = {
        "select": f"{COMMUN},{colonnes}",
        "where": f"({choix}) and dateparution>=date'{debut}' and dateparution<date'{fin}'",
        "limit": -1,
    }
    return telecharger(ADRESSE, chemin, params)


def nettoyer(con, famille, fichiers, sortie):
    """Passe la requête de nettoyage de la famille sur les fichiers bruts."""
    liste = ", ".join(f"'{f}'" for f in fichiers)
    con.execute(f"CREATE OR REPLACE VIEW brut AS SELECT * FROM read_parquet([{liste}], union_by_name=true)")
    return ecrire_parquet(con, (DOSSIER_SQL / f"{famille}.sql").read_text(), sortie)


def annee_complete(annee, familles=None):
    con = ouvrir()
    for famille in familles or FAMILLES:
        bruts = []
        for debut, fin in mois_de(annee):
            brut = Path(f"/tmp/brut/{famille}_{debut}.parquet")
            collecter(famille, debut, fin, brut)
            bruts.append(brut)
        nettoyer(con, famille, bruts, DOSSIER_DONNEES / "bodacc" / f"{famille}_{annee}.parquet")
        for brut in bruts:
            brut.unlink()


if __name__ == "__main__":
    annee = int(sys.argv[1]) if len(sys.argv) > 1 else date.today().year
    dire(f"BODACC {annee}")
    annee_complete(annee, sys.argv[2:])
