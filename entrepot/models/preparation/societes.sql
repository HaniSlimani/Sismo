-- Une ligne par société commerciale, avec son secteur (11 groupes de la Banque de France).
SELECT
    s.*,
    coalesce(d.code_secteur, 'XX') AS code_secteur
FROM {{ source('brut', 'societes') }} s
LEFT JOIN {{ ref('ref_divisions') }} d ON d.code_division = left(s.naf, 2) AND s.nomenclature = 'NAFRev2'
