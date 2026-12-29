"""Les « autres jugements » de 2026 dont on ne sait pas lire l'étape : quelles formules, dans quels tribunaux ?"""
from pathlib import Path
from collecte.bodacc import collecter
from collecte.outils import DOSSIER_SQL, mois_de, ouvrir
con = ouvrir()
fichiers = []
for debut, fin in mois_de(2026):
    f = Path(f"/tmp/brut/s_{debut}.parquet"); collecter("collective", debut, fin, f); fichiers.append(str(f))
con.execute(f"CREATE VIEW brut AS SELECT * FROM read_parquet({fichiers}, union_by_name=true)")
con.execute("CREATE TABLE propre AS " + (DOSSIER_SQL / "collective.sql").read_text())
con.execute("""CREATE TABLE t AS SELECT b.id, b.numerodepartement d, p.nature, p.etape_texte, regexp_replace(regexp_replace(lower(strip_accents(coalesce(json_extract_string(b.jugement, '$.complementJugement'), ''))), '[0-9]+', '#', 'g'), '\\s+', ' ', 'g') AS texte
  FROM brut b JOIN propre p USING (id) WHERE p.nature ILIKE 'Autre%jugement%'""")
def m(titre, q, n):
    print("=====", titre, flush=True)
    for l in con.execute(q).fetchmany(n): print(" | ".join(str(x) for x in l))
m("sans étape, par début de texte", "SELECT count(*) n, left(texte, 70) FROM t WHERE etape_texte IS NULL GROUP BY 2 HAVING count(*) >= 4 ORDER BY 1 DESC", 130)
m("sans étape et parlant de liquidation ou de redressement au début", "SELECT count(*) n, left(texte, 110) FROM t WHERE etape_texte IS NULL AND regexp_matches(left(texte, 200), 'liquidation|redressement') GROUP BY 2 HAVING count(*) >= 3 ORDER BY 1 DESC", 90)
m("étape autre", "SELECT count(*) n, left(texte, 100) FROM t WHERE etape_texte = 'autre' GROUP BY 2 HAVING count(*) >= 3 ORDER BY 1 DESC", 40)
m("sans étape, par département", "SELECT d, count(*) n, count(*) FILTER (regexp_matches(texte, 'liquidation')) l FROM t WHERE etape_texte IS NULL GROUP BY 1 ORDER BY 2 DESC", 25)
con.execute(f"CREATE TABLE toutes AS SELECT p.*, year(date_jugement) a FROM propre p")
m("Moselle, natures par mois", "SELECT month(date_parution) mois, nature, coalesce(etape_texte,'rien'), count(*) n FROM propre WHERE departement = '57' GROUP BY ALL ORDER BY 1, 4 DESC", 120)
