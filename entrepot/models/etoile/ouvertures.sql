-- Toutes les défaillances, au sens de la Banque de France : chaque ouverture de redressement ou de liquidation directe,
-- pour les sociétés comme pour les entrepreneurs individuels (comptés, jamais identifiés).
SELECT
    p.id, p.siren, p.date_jugement, p.date_parution, p.etape AS type,
    coalesce(d.code_departement, 'XX') AS code_departement,
    coalesce(s.code_secteur, 'XX')     AS code_secteur,
    CASE WHEN p.siren IS NOT NULL THEN 'société' WHEN p.personne = 'pp' THEN 'personne' ELSE 'autre' END AS nature
FROM {{ ref('procedures') }} p
LEFT JOIN {{ ref('societes') }} s USING (siren)
-- le département du siège, pas celui du tribunal : celui de Belfort juge aussi des sociétés du Doubs
LEFT JOIN {{ ref('ref_departements') }} d ON d.code_departement = coalesce(s.departement, p.departement)
WHERE p.etape IN ('redressement', 'liquidation')
-- deux ouvertures à moins de deux ans d'écart : la deuxième annonce est la suite de la première, on ne la compte pas
QUALIFY p.siren IS NULL OR lag(p.date_jugement) OVER (PARTITION BY p.siren ORDER BY p.date_jugement, p.date_parution) IS NULL
        OR p.date_jugement > lag(p.date_jugement) OVER (PARTITION BY p.siren ORDER BY p.date_jugement, p.date_parution) + INTERVAL 24 MONTH
