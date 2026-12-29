-- Les procédures collectives, avec l'étape écrite en clair.
{{ config(materialized='table') }}

SELECT
    id, siren, personne, departement, nature, date_parution, date_inversee,
    -- 2 % des jugements n'ont pas de date lisible : on prend alors la date de parution
    coalesce(CASE WHEN date_jugement BETWEEN DATE '1985-01-01' AND date_parution THEN date_jugement END, date_parution) AS date_jugement,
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
FROM {{ source('brut', 'procedures') }}
WHERE date_parution IS NOT NULL
