"""La lecture du texte est-elle juste ? On la compare aux annonces dont la nature est claire."""
import duckdb

F = "donnees/final/procedures.parquet"
print(duckdb.sql(f"""
WITH clair AS (SELECT CASE WHEN nature ILIKE '%ouverture de liquidation%' THEN 'liquidation' WHEN nature ILIKE '%ouverture%redressement%' THEN 'redressement'
      WHEN nature ILIKE 'Jugement de conversion en liquidation%' OR nature ILIKE '%solution du plan de redressement%liquidation%' THEN 'conversion' WHEN nature ILIKE 'Jugement de cl%ture%' THEN 'cloture'
      WHEN nature ILIKE '%ouverture%sauvegarde%' THEN 'sauvegarde' END AS nature_claire, coalesce(etape_texte, 'rien') AS lu, year(date_parution) >= 2023 AS recent FROM '{F}')
SELECT nature_claire, recent, count(*) n, avg((lu='liquidation')::int)::decimal(5,3) liquidation, avg((lu='redressement')::int)::decimal(5,3) redressement, avg((lu='conversion')::int)::decimal(5,3) conversion,
       avg((lu='cloture')::int)::decimal(5,3) cloture, avg((lu='sauvegarde')::int)::decimal(5,3) sauvegarde, avg((lu='plan')::int)::decimal(5,3) plan, avg((lu='autre')::int)::decimal(5,3) autre, avg((lu='rien')::int)::decimal(5,3) rien
FROM clair WHERE nature_claire IS NOT NULL GROUP BY 1, 2 ORDER BY 1, 2""").df().to_string())
print(duckdb.sql(f"SELECT year(date_parution) a, nature, coalesce(etape_texte,'rien') lu, count(*) n FROM '{F}' WHERE nature ILIKE 'Autre%jugement%' AND year(date_parution) >= 2023 GROUP BY ALL ORDER BY 1, 4 DESC").df().to_string())
