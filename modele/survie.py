"""
Que deviennent les entreprises dix ans après leur création, métier par métier ? Et celles placées en redressement ?

    python -m modele.survie

On suit les sociétés commerciales créées pendant trois années entières, les plus récentes qui ont déjà dix ans de recul.
À chaque anniversaire, chacune est dans une de ces trois cases :
- faillite : un redressement ou une liquidation judiciaire a été ouvert ;
- arrêt sans faillite : l'INSEE la note fermée, et aucun tribunal ne l'avait placée en procédure ;
- toujours là.
Le métier est celui de ses débuts : celui d'aujourd'hui dépendrait de la suite de l'histoire.

Sortie : resultats/survie.json
"""

import csv
import json
from pathlib import Path

import duckdb
import pandas as pd

from collecte.outils import dire
from modele.photographier import BASE

METIERS = Path("publier/metiers.csv")
SORTIE = Path("resultats/survie.json")
MINIMUM = 1000          # en dessous, un pourcentage par métier bougerait trop
ANNEES = range(1, 11)

SUIVIES = """
CREATE TEMP TABLE suivies AS
WITH fin AS (SELECT max(date_parution) AS jour FROM procedures),
debuts AS (SELECT siren, arg_min(naf, date_debut) AS naf FROM periodes WHERE naf IS NOT NULL GROUP BY siren)
SELECT s.siren, s.date_creation, m.nom, m.famille, d.date_jugement AS chute,
       CASE WHEN s.etat = 'C' AND (d.date_jugement IS NULL OR s.date_etat < d.date_jugement) THEN s.date_etat END AS arret
FROM societes s CROSS JOIN fin
JOIN debuts USING (siren)
LEFT JOIN metiers m ON m.code = debuts.naf
LEFT JOIN defaillances d USING (siren)
WHERE s.categorie_juridique BETWEEN 5000 AND 5999
  -- un mois de marge : les derniers jugements ne sont pas encore tous parus
  AND s.date_creation > fin.jour - INTERVAL 1 MONTH - INTERVAL 13 YEAR AND s.date_creation <= fin.jour - INTERVAL 1 MONTH - INTERVAL 10 YEAR
"""

REDRESSEMENTS = """
WITH fin AS (SELECT max(date_parution) AS jour FROM procedures),
entrees AS (
    SELECT siren, min(date_jugement) AS debut FROM procedures, fin
    WHERE etape = 'redressement' AND siren IS NOT NULL GROUP BY siren, fin.jour
    HAVING min(date_jugement) BETWEEN fin.jour - INTERVAL 1 MONTH - INTERVAL 8 YEAR AND fin.jour - INTERVAL 1 MONTH - INTERVAL 5 YEAR
),
suites AS (
    SELECT e.siren, e.debut,
           min(p.date_jugement) FILTER (WHERE p.etape IN ('liquidation', 'conversion') AND p.date_jugement >= e.debut) AS liquidee,
           min(p.date_jugement) FILTER (WHERE p.etape = 'plan' AND p.date_jugement >= e.debut) AS plan
    FROM entrees e LEFT JOIN procedures p USING (siren) GROUP BY ALL
)
SELECT min(year(debut)) AS de, max(year(debut)) AS a, count(*) AS suivies, avg(coalesce(plan <= debut + INTERVAL 5 YEAR, FALSE)::INT) AS plan,
       {annees}
FROM suites
"""


def courbe(con, ou, groupe):
    """La part tombée et la part arrêtée autrement, à chaque anniversaire."""
    colonnes = ", ".join(
        f"avg(coalesce(chute <= date_creation + INTERVAL {k} YEAR, FALSE)::INT) AS c{k}, "
        # arrêtée avant l'anniversaire, et pas déjà tombée à cette date
        f"avg((coalesce(arret <= date_creation + INTERVAL {k} YEAR, FALSE) AND NOT coalesce(chute <= date_creation + INTERVAL {k} YEAR, FALSE))::INT) AS a{k}"
        for k in ANNEES)
    return con.execute(f"SELECT {groupe}, count(*) AS n, {colonnes} FROM suivies WHERE {ou} GROUP BY ALL HAVING count(*) >= {MINIMUM} ORDER BY n DESC").df()


def en_ligne(ligne):
    chutes, arrets = ([round(100 * float(ligne[f"{lettre}{k}"]), 1) for k in ANNEES] for lettre in "ca")
    return {"n": int(ligne["n"]), "chutes": chutes, "arrets": arrets}


def mesurer(con):
    con.register("metiers", pd.DataFrame(csv.DictReader(METIERS.open(encoding="utf-8"))))
    con.execute(SUIVIES)
    de, a = con.execute("SELECT min(date_creation), max(date_creation) FROM suivies").fetchone()
    ensemble = courbe(con, "TRUE", "'ensemble' AS nom").iloc[0]
    par_metier = courbe(con, "nom IS NOT NULL AND nom <> 'Activité inconnue'", "nom, any_value(famille) AS famille")
    r = con.execute(REDRESSEMENTS.format(annees=", ".join(f"avg(coalesce(liquidee <= debut + INTERVAL {k} YEAR, FALSE)::INT) AS l{k}" for k in range(1, 6)))).df().iloc[0]
    return {
        "creees": [str(de)[:10], str(a)[:10]],
        "ensemble": en_ligne(ensemble),
        "metiers": [{"nom": m["nom"], "famille": m["famille"], **en_ligne(m)} for _, m in par_metier.iterrows()],
        "redressements": {"annees": [int(r["de"]), int(r["a"])], "suivies": int(r["suivies"]), "plan": round(100 * float(r["plan"]), 1), "liquidees": [round(100 * float(r[f"l{k}"]), 1) for k in range(1, 6)]},
    }


if __name__ == "__main__":
    with duckdb.connect(str(BASE), read_only=True) as con:
        resultat = mesurer(con)
    SORTIE.parent.mkdir(exist_ok=True)
    SORTIE.write_text(json.dumps(resultat, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    dire(f"survie : {len(resultat['metiers'])} métiers, {resultat['ensemble']['n']} sociétés créées de {resultat['creees'][0]} à {resultat['creees'][1]}")
    dire(f"redressements : {resultat['redressements']}")
