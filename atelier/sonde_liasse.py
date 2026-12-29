import duckdb, requests, time
u = requests.head("https://www.data.gouv.fr/api/1/datasets/r/c4ac8f98-2c97-4417-9070-0cbb9de03875", allow_redirects=True).url
c = duckdb.connect(); c.execute("install httpfs; load httpfs")
print(u)
for l in c.execute(f"describe select * from read_parquet('{u}')").fetchall(): print(l[:2])
t = time.time()
print(c.execute(f"select type_bilan, confidentiality, count(*), min(date_cloture_exercice), max(date_cloture_exercice) from read_parquet('{u}') group by 1,2 order by 3 desc").fetchall(), time.time()-t)
c.execute(f"create table e as select * from read_parquet('{u}') using sample reservoir(200000 rows) repeatable (3)")
print("echantillon", time.time()-t)
for tb in ("C", "S"):
    n = c.execute("select count(*) from e where type_bilan=?", [tb]).fetchone()[0]
    print("---", tb, n)
    for conf in ("Public", "Partiellement confidentiel"):
        m = c.execute("select count(*) from e where type_bilan=? and confidentiality=?", [tb, conf]).fetchone()[0]
        r = c.execute("select k, count(*) from (select unnest(map_keys(liasse)) k from e where type_bilan=? and confidentiality=?) group by 1 order by 2 desc", [tb, conf]).fetchall()
        print(conf, m, " ".join(f"{k}:{round(100*v/m)}" for k, v in r))
print(c.execute("select siren, date_cloture_exercice, type_bilan, liasse from e where type_bilan='C' and confidentiality='Public' limit 2").fetchall())
print(c.execute("select siren, date_cloture_exercice, type_bilan, liasse from e where type_bilan='S' and confidentiality='Public' limit 2").fetchall())
