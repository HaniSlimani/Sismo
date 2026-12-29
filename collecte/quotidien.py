"""
Ajoute les jugements parus depuis la dernière collecte à donnees/final/procedures.parquet.

    python -m collecte.quotidien

Chaque matin, le relevé repart des fichiers publiés avec le projet et lit seulement les journaux suivants.
"""

from datetime import date, timedelta
from pathlib import Path

from collecte.bodacc import collecter, nettoyer
from collecte.outils import DOSSIER_DONNEES, dire, ecrire_parquet, mois_de, ouvrir

MARGE = timedelta(days=5)  # on relit quelques jours : une annonce peut être ajoutée après coup


def periodes(debut, fin):
    """Découpe en mois, comme la grande collecte."""
    for annee in range(debut.year, fin.year + 1):
        for a, b in mois_de(annee, fin):
            if b > debut:
                yield max(a, debut), b


def ajouter(con, final, nouveau):
    """Fusionne : une annonce déjà connue n'est pas comptée deux fois, et la version la plus récente gagne."""
    ancien = final / "procedures.parquet"
    provisoire = final / "procedures_nouveau.parquet"
    lignes = ecrire_parquet(con, f"""
        WITH tout AS (
            SELECT *, 1 AS frais FROM '{nouveau}'
            UNION ALL BY NAME SELECT *, 0 AS frais FROM '{ancien}'
        )
        SELECT * EXCLUDE (frais) REPLACE (CASE WHEN siren IN (SELECT siren FROM '{final}/societes.parquet') THEN siren END AS siren)
        FROM tout QUALIFY row_number() OVER (PARTITION BY id ORDER BY frais DESC) = 1
        ORDER BY siren, date_parution""", provisoire)
    provisoire.replace(ancien)
    return lignes


def mettre_a_jour(final=DOSSIER_DONNEES / "final", aujourdhui=None):
    con = ouvrir()
    aujourdhui = aujourdhui or date.today()
    dernier = con.execute(f"SELECT max(date_parution) FROM '{final}/procedures.parquet'").fetchone()[0]
    avant = con.execute(f"SELECT count(*) FROM '{final}/procedures.parquet'").fetchone()[0]
    bruts = []
    for debut, fin in periodes(dernier - MARGE, aujourdhui):
        brut = Path(f"/tmp/brut/quotidien_{debut}.parquet")
        collecter("collective", debut, fin, brut)
        bruts.append(brut)
    nouveau = Path("/tmp/brut/quotidien.parquet")
    nettoyer(con, "collective", bruts, nouveau)
    apres = ajouter(con, final, nouveau)
    dire(f"journaux lus depuis le {dernier - MARGE}, {apres - avant} annonces nouvelles")


if __name__ == "__main__":
    mettre_a_jour()
