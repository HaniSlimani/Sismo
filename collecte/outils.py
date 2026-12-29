"""Petits outils partagés par les scripts de collecte."""

import time
from datetime import date
from pathlib import Path

import duckdb
import requests

DOSSIER_SQL = Path(__file__).parent / "sql"
DOSSIER_DONNEES = Path("donnees")


def dire(message):
    """Affiche un message avec l'heure, sans attendre la fin du script."""
    print(time.strftime("%H:%M:%S"), message, flush=True)


def telecharger(url, chemin, params=None, essais=5):
    """Télécharge un fichier. En cas d'erreur, attend un peu et recommence."""
    chemin = Path(chemin)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    provisoire = chemin.with_suffix(chemin.suffix + ".partiel")
    for essai in range(1, essais + 1):
        try:
            with requests.get(url, params=params, stream=True, timeout=(30, 600)) as reponse:
                reponse.raise_for_status()
                attendu = int(reponse.headers.get("content-length") or 0)
                with provisoire.open("wb") as fichier:
                    for morceau in reponse.iter_content(1 << 20):
                        fichier.write(morceau)
            recu = provisoire.stat().st_size
            if attendu and recu != attendu:
                raise OSError(f"fichier coupé : {recu} octets sur {attendu}")
            provisoire.rename(chemin)
            return chemin
        except (requests.RequestException, OSError) as erreur:
            if essai == essais:
                raise
            attente = 10 * 2 ** (essai - 1)
            dire(f"essai {essai} raté ({erreur}), nouvel essai dans {attente} s")
            time.sleep(attente)
    return chemin


def ouvrir(memoire="6GB"):
    """Ouvre DuckDB avec les fonctions de nettoyage déjà chargées."""
    con = duckdb.connect()
    con.execute(f"SET memory_limit='{memoire}'; SET temp_directory='/tmp/duckdb'; SET preserve_insertion_order=false")
    con.execute((DOSSIER_SQL / "macros.sql").read_text())
    return con


def ecrire_parquet(con, requete, chemin):
    """Exécute une requête et range le résultat dans un fichier Parquet compressé."""
    chemin = Path(chemin)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    con.execute(f"COPY ({requete}) TO '{chemin}' (FORMAT parquet, COMPRESSION zstd, COMPRESSION_LEVEL 9)")
    lignes = con.execute(f"SELECT count(*) FROM '{chemin}'").fetchone()[0]
    dire(f"{chemin.name} : {lignes:,} lignes, {chemin.stat().st_size / 1e6:.1f} Mo".replace(",", " "))
    return lignes


def mois_de(annee, fin=None):
    """Découpe une année en mois : (premier jour, premier jour du mois suivant)."""
    fin = fin or date.today()
    for mois in range(1, 13):
        debut = date(annee, mois, 1)
        if debut > fin:
            break
        yield debut, date(annee + mois // 12, mois % 12 + 1, 1)
