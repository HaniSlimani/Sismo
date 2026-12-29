-- La chute : premier redressement ou première liquidation de chaque société. Une seule ligne par société.
-- La sauvegarde n'en est pas une : l'entreprise paie encore ses dettes.
{{ config(materialized='table') }}

WITH jugements AS (
    SELECT siren, etape, date_jugement, date_parution, date_cessation
    FROM {{ ref('procedures') }}
    WHERE siren IS NOT NULL AND etape IN ('redressement', 'liquidation', 'conversion')
)
SELECT
    j.siren,
    arg_min(CASE WHEN j.etape = 'redressement' THEN 'redressement' ELSE 'liquidation' END, (j.date_jugement, j.date_parution)) AS type,
    min(j.date_jugement)                                  AS date_jugement,
    arg_min(j.date_parution, (j.date_jugement, j.date_parution)) AS date_parution,
    min(j.date_cessation)                                 AS date_cessation
FROM jugements j
GROUP BY j.siren
