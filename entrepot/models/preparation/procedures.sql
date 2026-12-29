-- Les procédures collectives, avec l'étape écrite en clair.
{{ config(materialized='table') }}

WITH dates AS (
    SELECT * REPLACE (
        -- un jugement daté d'après sa parution : si l'écart est petit, c'est la parution qui est fausse, sinon c'est le jugement
        CASE WHEN date_jugement BETWEEN date_parution AND date_parution + INTERVAL 60 DAY THEN date_jugement ELSE date_parution END AS date_parution,
        CASE WHEN date_jugement BETWEEN DATE '1985-01-01' AND date_parution + INTERVAL 60 DAY THEN date_jugement ELSE date_parution END AS date_jugement,
        {{ reparer('famille') }} AS famille,
        {{ reparer('nature') }}  AS nature
    )
    FROM {{ source('brut', 'procedures') }}
    WHERE date_parution IS NOT NULL
)
SELECT
    id, siren, personne, departement, nature, date_parution, date_inversee, date_jugement,
    CASE WHEN date_cessation BETWEEN date_jugement - INTERVAL 36 MONTH AND date_jugement THEN date_cessation END AS date_cessation,
    CASE
        WHEN type_avis = 'annulation' OR famille LIKE 'Rétractation%'                          THEN 'annulation'
        WHEN famille = 'Jugement d''ouverture' AND nature ILIKE '%sauvegarde%'                 THEN 'sauvegarde'
        WHEN famille = 'Jugement d''ouverture' AND nature ILIKE '%redressement%'               THEN 'redressement'
        WHEN famille = 'Jugement d''ouverture' AND nature ILIKE '%liquidation%'                THEN 'liquidation'
        WHEN nature ILIKE '%conversion en liquidation%'
          OR nature ILIKE '%résolution du plan%liquidation%'                                   THEN 'conversion'
        WHEN nature ILIKE '%conversion en redressement%'
          OR nature ILIKE '%résolution du plan%redressement judiciaire'
          OR nature ILIKE '%ouvrant une procédure de redressement%'                            THEN 'redressement'
        WHEN nature IN ('Autre jugement prononçant', 'Autre jugement d''ouverture') AND texte_liquidation  THEN 'liquidation'
        WHEN nature IN ('Autre jugement prononçant', 'Autre jugement d''ouverture') AND texte_redressement THEN 'redressement'
        WHEN famille = 'Jugement de clôture'                                                   THEN 'cloture'
        WHEN nature ILIKE '%plan de redressement%' OR nature ILIKE '%plan de sauvegarde%'
          OR nature ILIKE '%plan de continuation%'                                             THEN 'plan'
        WHEN nature ILIKE '%plan de cession%'                                                  THEN 'cession'
        ELSE 'autre'
    END AS etape
FROM dates
