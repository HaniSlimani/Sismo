"""
Prend une photo de toutes les sociétés à une date donnée, avec ce qui était public ce jour-là,
et ajoute la réponse quand on la connaît : la société est-elle tombée dans l'année qui suit ?

    python -m modele.photographier 2025-12-31
"""

import sys
from datetime import date, timedelta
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


# Les fichiers ne sont pas mis à jour tous les jours. Fin 2026, celui des ratios s'arrêtait aux dépôts parus
# 117 jours plus tôt, celui des liasses 330 jours plus tôt. On impose le même retard aux photos du passé :
# sans ça, le modèle apprendrait avec des bilans plus frais que ceux qu'il aura le jour de la vraie prévision.
RETARDS = {"ratios": 117, "liasses": 330, "sirene": 90}


def photographier(con, jour, **retards):
    """Crée la table temporaire "photo" : une ligne par société vivante ce jour-là."""
    retards = RETARDS | retards
    registre = jour - timedelta(days=retards["sirene"])
    script = REQUETE.replace("$photo", f"DATE '{jour}'").replace("$registre", f"DATE '{registre}'")
    script = script.replace("$retard_ratios", str(retards["ratios"])).replace("$retard_liasses", str(retards["liasses"]))
    con.execute(script)
    return con.execute("SELECT count(*) FROM photo").fetchone()[0]


def enregistrer(con, jour, dossier=PHOTOS, **retards):
    """Prend la photo, ajoute la réponse, et la range en Parquet."""
    nombre = photographier(con, jour, **retards)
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
    for jour in sys.argv[1:]:
        with ouvrir_base() as con:  # une connexion par photo, pour rendre la mémoire à chaque fois
            enregistrer(con, date.fromisoformat(jour))
