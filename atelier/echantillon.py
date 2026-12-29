"""Un dixième des sociétés, pour travailler vite, et quelques comptages sur tout."""
from pathlib import Path
from collecte.outils import ouvrir, ecrire_parquet, dire
con = ouvrir("11GB")
F = Path("donnees/final"); S = Path("echantillon"); S.mkdir(exist_ok=True)
for f in sorted(F.glob("*.parquet")):
    if f.stem == "procedures":
        ecrire_parquet(con, f"SELECT * FROM '{f}' WHERE siren % 10 = 3 OR siren IS NULL", S / f.name)
    else:
        ecrire_parquet(con, f"SELECT * FROM '{f}' WHERE siren % 10 = 3", S / f.name)
def montrer(titre, r, n=400):
    print("\n---", titre)
    c = con.execute(r)
    print(" | ".join(x[0] for x in c.description))
    for l in c.fetchmany(n): print(" | ".join(str(x) for x in l))
montrer("procedures par annee", f"select year(date_parution) a, count(*) n, count(siren) avec_siren, sum(date_inversee::int) inversees, sum((date_jugement is null)::int) sans_date, sum((date_parution<date_jugement)::int) avant_jugement, sum((date_cessation is not null)::int) avec_cessation from '{F}/procedures.parquet' group by 1 order by 1")
montrer("familles et natures", f"select famille, nature, count(*) n, min(year(date_parution)) a, max(year(date_parution)) b, sum(texte_liquidation::int) tl, sum(texte_redressement::int) tr from '{F}/procedures.parquet' group by 1,2 order by n desc", 160)
montrer("type avis", f"select type_avis, personne, count(*) from '{F}/procedures.parquet' group by all order by 3 desc")
montrer("textes des modifications", "select texte, count(*) n from read_parquet('donnees/bodacc/modification_*.parquet') group by 1 order by 2 desc", 150)
montrer("textes rares utiles", "select texte, count(*) n from read_parquet('donnees/bodacc/modification_*.parquet') where capitaux_perdus or capital_baisse or texte like '%perte%' or texte like '%poursuite%' or texte like '%continuation%' group by 1 order by 2 desc", 80)
montrer("types de depot", f"select type_depot, confidentiel, count(*) n from '{F}/comptes.parquet' group by 1,2 order by 3 desc", 40)
montrer("comptes par an", f"select year(date_parution), count(*), count(distinct siren), sum(confidentiel::int) from '{F}/comptes.parquet' group by 1 order by 1")
montrer("societes etat x tranche", f"select etat, tranche_effectif, count(*) n, min(annee_effectif), max(annee_effectif) from '{F}/societes.parquet' group by 1,2 order by 1,3 desc", 80)
montrer("societes etat x employeur", f"select etat, employeur, count(*) n from '{F}/societes.parquet' group by 1,2 order by 3 desc")
montrer("categories juridiques", f"select categorie_juridique, etat, count(*) n from '{F}/societes.parquet' group by 1,2 order by 3 desc", 40)
montrer("bilans par an", f"select year(date_cloture), count(*), count(distinct siren), sum((ca is null)::int) from '{F}/bilans.parquet' group by 1 order by 1")
