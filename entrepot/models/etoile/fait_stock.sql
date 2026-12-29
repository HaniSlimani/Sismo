-- Combien de sociétés en activité à la fin de chaque année ? C'est le dénominateur des taux de défaillance.
-- Sans les sociétés fantômes, « actives » sur le papier mais dont le code d'activité date d'avant 2008.
WITH fins AS (
    SELECT unnest(range(2008, year(current_date)::BIGINT + 1)) AS annee
),
jours AS (
    SELECT annee, least(make_date(annee, 12, 31), (SELECT max(date_debut) FROM {{ ref('periodes') }} WHERE date_debut <= current_date)) AS jour FROM fins
)
SELECT
    j.annee,
    j.jour,
    coalesce(d.code_secteur, 'XX')       AS code_secteur,
    coalesce(g.code_departement, 'XX')   AS code_departement,
    count(*)                             AS societes
FROM jours j
JOIN {{ ref('periodes') }} p ON p.etat = 'A' AND p.naf IS NOT NULL AND p.date_debut <= j.jour AND (p.date_fin IS NULL OR p.date_fin >= j.jour)
LEFT JOIN {{ ref('ref_divisions') }} d ON d.code_division = left(p.naf, 2)
LEFT JOIN {{ ref('ref_departements') }} g ON g.code_departement = p.departement
GROUP BY ALL
