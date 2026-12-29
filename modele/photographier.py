"""
Prend une photo de toutes les sociétés à une date donnée, avec ce qui était public ce jour-là,
et ajoute la réponse quand on la connaît : la société est-elle tombée dans l'année qui suit ?

    python -m modele.photographier 2025-12-31
"""

import sys
from datetime import date
from pathlib import Path

import duckdb

from collecte.outils import DOSSIER_DONNEES, dire

REQUETE = (Path(__file__).parent / "photo.sql").read_text()
BASE = DOSSIER_DONNEES / "sismo.duckdb"
PHOTOS = DOSSIER_DONNEES / "photos"

# La réponse : premier redressement ou première liquidation, jugé dans les 12 (ou 18) mois après la photo.
# Une société jugée avant la photo mais annoncée après est retirée : ce jour-là, elle était déjà tombée.
AVEC_REPONSE = """
SELECT p.*,
       d.date_jugement,
       d.date_jugement IS NOT NULL AND d.date_jugement <= p.photo + INTERVAL 12 MONTH AS tombe_12m,
       d.date_jugement IS NOT NULL AND d.date_jugement <= p.photo + INTERVAL 18 MONTH AS tombe_18m
FROM photo p
LEFT JOIN defaillances d USING (siren)
WHERE d.date_jugement IS NULL OR d.date_jugement > p.photo
"""


def photographier(con, jour):
    """Crée la table temporaire "photo" : une ligne par société vivante ce jour-là."""
    con.execute("CREATE OR REPLACE TEMP TABLE photo AS " + REQUETE.replace("$photo", f"DATE '{jour}'"))
    return con.execute("SELECT count(*) FROM photo").fetchone()[0]


def enregistrer(con, jour, dossier=PHOTOS):
    """Prend la photo, ajoute la réponse, et la range en Parquet."""
    nombre = photographier(con, jour)
    dossier.mkdir(parents=True, exist_ok=True)
    chemin = dossier / f"photo_{jour}.parquet"
    con.execute(f"COPY ({AVEC_REPONSE}) TO '{chemin}' (FORMAT parquet, COMPRESSION zstd)")
    tombees = con.execute(f"SELECT sum(tombe_12m::INT) FROM '{chemin}'").fetchone()[0]
    dire(f"photo du {jour} : {nombre:,} sociétés, {tombees:,} tombées dans les 12 mois".replace(",", " "))
    return chemin


def ouvrir_base(chemin=BASE, memoire="11GB"):
    con = duckdb.connect(str(chemin), read_only=True)
    con.execute(f"SET memory_limit='{memoire}'; SET temp_directory='/tmp/duckdb'; SET preserve_insertion_order=false")
    return con


if __name__ == "__main__":
    con = ouvrir_base()
    for jour in sys.argv[1:]:
        enregistrer(con, date.fromisoformat(jour))
