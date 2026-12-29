-- Une ligne par société commerciale, avec son secteur (11 groupes de la Banque de France).
-- Le secteur se lit sur les deux premiers chiffres du code d'activité. Ils sont les mêmes en NAF 2008 et en NAF 2025,
-- sauf la réparation automobile (45, supprimée en 2025). Les nomenclatures d'avant 2008 ne sont pas comparables.
SELECT
    s.*,
    coalesce(d.code_secteur, 'XX') AS code_secteur
FROM {{ source('brut', 'societes') }} s
LEFT JOIN {{ ref('ref_divisions') }} d ON d.code_division = left(s.naf, 2) AND s.nomenclature NOT IN ('NAP', 'NAFRev1', 'NAF1993')
