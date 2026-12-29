"""
Recompte les chutes par un autre chemin : une requête directe dans les fichiers publiés, sans l'entrepôt ni les photos.

    python -m modele.recompter 2024 2025 2026

Si les deux chemins donnent le même nombre, le modèle est bien jugé sur les vraies chutes.
"""

import sys

import duckdb

from collecte.outils import DOSSIER_DONNEES, dire
from modele.photographier import PHOTOS, RETARDS

REQUETE = """
WITH jugements AS (
    SELECT siren, date_parution, least(date_jugement, date_parution) AS jour,
           (famille = 'Jugement d''ouverture' AND nature NOT ILIKE '%sauvegarde%' AND (nature ILIKE '%redressement%' OR nature ILIKE '%liquidation%'))
           OR nature ILIKE '%conversion en liquidation%' OR nature ILIKE '%conversion en redressement%' OR nature ILIKE '%ouvrant une procédure de redressement%'
           OR (nature ILIKE '%résolution du plan%' AND (nature ILIKE '%liquidation%' OR nature ILIKE '%redressement judiciaire'))
           OR (nature ILIKE 'Autre%jugement%' AND etape_texte IN ('redressement', 'liquidation', 'conversion')) AS chute
    FROM '{fichiers}/procedures.parquet'
    WHERE siren IS NOT NULL AND type_avis <> 'annulation'
),
premieres AS (SELECT siren, min(jour) FILTER (chute) AS tombe, min(date_parution) AS premiere_annonce FROM jugements GROUP BY siren),
tombees AS (
    SELECT siren FROM premieres
    WHERE year(tombe) = {annee} AND premiere_annonce > DATE '{annee}-01-01' - 1
)
-- on garde celles qui étaient encore en activité au répertoire, trois mois avant la photo
SELECT count(DISTINCT siren)
FROM tombees JOIN '{fichiers}/periodes.parquet' p USING (siren) JOIN '{fichiers}/societes.parquet' s USING (siren)
WHERE p.etat = 'A' AND p.naf IS NOT NULL AND p.date_debut <= {registre} AND (p.date_fin IS NULL OR p.date_fin >= {registre}) AND s.date_creation <= {registre}
"""


def recompter(annee, fichiers=DOSSIER_DONNEES / "final"):
    registre = f"(DATE '{annee - 1}-12-31' - {RETARDS['sirene']})"
    return duckdb.sql(REQUETE.format(annee=annee, fichiers=fichiers, registre=registre)).fetchall()[0][0]


if __name__ == "__main__":
    for annee in map(int, sys.argv[1:]):
        photo = PHOTOS / f"photo_{annee - 1}-12-31.parquet"
        dire(f"{annee} : {recompter(annee)} chutes recomptées")
        if photo.exists():
            dire(f"{annee} : {duckdb.sql(f"SELECT sum(tombe_12m::INT) FROM '{photo}'").fetchall()[0][0]} chutes dans la photo")
