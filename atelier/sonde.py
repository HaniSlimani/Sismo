"""Essai des sources : vitesse, taille et colonnes de chaque telechargement."""
import time, os, sys
import requests, duckdb

BODACC = "https://bodacc-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/annonces-commerciales/exports/parquet"
RATIOS = "https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/ratios_inpi_bce/exports/parquet"
con = duckdb.connect()

def prendre(nom, url, params):
    t = time.time()
    try:
        with requests.get(url, params=params, stream=True, timeout=600) as r:
            print(nom, r.status_code, dict((k, v) for k, v in r.headers.items() if k.lower() in ("content-type", "x-ratelimit-remaining", "x-ratelimit-limit", "content-length", "content-disposition")))
            if r.status_code != 200:
                print(r.text[:500]); return None
            with open(f"/tmp/{nom}.parquet", "wb") as f:
                for m in r.iter_content(1 << 20):
                    f.write(m)
    except Exception as e:
        print(nom, "ERREUR", e); return None
    n = con.execute(f"select count(*) from '/tmp/{nom}.parquet'").fetchone()[0]
    d = time.time() - t
    print(f"{nom}: {n} lignes, {os.path.getsize(f'/tmp/{nom}.parquet')/1e6:.1f} Mo, {d:.0f} s, {n/d:.0f} lignes/s")
    for c in con.execute(f"describe select * from '/tmp/{nom}.parquet'").fetchall():
        print("    ", c[0], c[1])
    sys.stdout.flush()
    return n

commun = "id,parution,dateparution,publicationavis,typeavis,familleavis,numerodepartement,registre"
for nom, famille, champs, a, b in [
    ("collective", "collective", commun + ",listepersonnes,jugement", "2024-06-01", "2024-07-01"),
    ("dpc", "dpc", commun + ",depot", "2024-07-01", "2024-08-01"),
    ("modification", "modification", commun + ",modificationsgenerales", "2024-06-01", "2024-07-01"),
    ("creation", "creation", commun + ",acte,listepersonnes", "2024-06-01", "2024-07-01"),
    ("radiation", "radiation", commun + ",radiationaurcs", "2024-06-01", "2024-07-01"),
    ("vente", "vente", commun + ",acte", "2024-06-01", "2024-07-01"),
]:
    prendre(nom, BODACC, {"select": champs, "where": f'familleavis="{famille}" and dateparution>=date\'{a}\' and dateparution<date\'{b}\'', "limit": -1})

prendre("ratios", RATIOS, {"where": "date_cloture_exercice>=date'2024-12-31' and date_cloture_exercice<date'2025-01-01'", "limit": -1})

print("--- natures de jugement, juin 2024")
for l in con.execute("""select json_extract_string(jugement,'$.famille') f, json_extract_string(jugement,'$.nature') n, count(*) c
                        from '/tmp/collective.parquet' group by all order by c desc limit 60""").fetchall():
    print("   ", l)

print("--- SIRENE")
for nom, rid in [("StockUniteLegale", "350182c9-148a-46e0-8389-76c2ec1374a3"), ("StockUniteLegaleHistorique", "1b9290ed-d0bc-461f-ba31-0250a99cc140"),
                 ("StockEtablissementHistorique", "2b3a0c79-f97b-46b8-ac02-8be6c1f01a8c"), ("StockEtablissement", "a29c1297-1f92-4e2a-8f6b-8c902ce96c5f")]:
    r = requests.head(f"https://www.data.gouv.fr/api/1/datasets/r/{rid}", allow_redirects=True, timeout=60)
    print(nom, r.status_code, r.url, r.headers.get("content-length"), r.headers.get("accept-ranges"))
    try:
        con.execute("install httpfs; load httpfs")
        t = time.time()
        for c in con.execute(f"describe select * from read_parquet('{r.url}')").fetchall():
            print("    ", c[0], c[1])
        print("    lignes", con.execute(f"select count(*) from read_parquet('{r.url}')").fetchone()[0], f"{time.time()-t:.1f} s")
    except Exception as e:
        print("   httpfs:", str(e)[:300])
