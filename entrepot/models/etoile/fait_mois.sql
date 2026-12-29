-- La table lue par Power BI et par le site : défaillances par mois, secteur, département et type.
SELECT
    date_trunc('month', date_jugement)::DATE AS mois,
    code_secteur, code_departement, type, nature,
    count(*)                                 AS defaillances
FROM {{ ref('ouvertures') }}
WHERE date_jugement >= DATE '{{ var("premier_jour") }}'
GROUP BY ALL
