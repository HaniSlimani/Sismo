-- Procédures collectives : sauvegarde, redressement, liquidation.
-- Le texte complet du jugement cite des personnes : on en tire deux dates, puis on ne le garde pas.
WITH lu AS (
    SELECT
        id,
        lire_siren(registre)                                   AS siren,
        parution,
        dateparution,
        typeavis                                               AS type_avis,
        numerodepartement                                      AS departement,
        regexp_extract(listepersonnes, '"typePersonne"\s*:\s*"(p[mp])"', 1) AS personne,
        json_extract_string(jugement, '$.famille')             AS famille,
        json_extract_string(jugement, '$.nature')              AS nature,
        lire_date(json_extract_string(jugement, '$.date'))     AS date_jugement,
        lower(strip_accents(coalesce(json_extract_string(jugement, '$.complementJugement'), ''))) AS texte
    FROM brut
)
SELECT
    id, siren, personne, departement, type_avis, parution, famille, nature,
    date_a_l_endroit(dateparution, parution)                    AS date_parution,
    date_a_l_endroit(dateparution, parution) <> dateparution    AS date_inversee,
    date_jugement,
    -- le jour où l'entreprise a cessé de payer, souvent des mois avant le jugement
    lire_date(regexp_extract(texte,
        'cessation (?:des|de) paiements?.{0,70}?([0-9]{1,2}(?:er)?\s+[a-z]+\s+[12][0-9]{3}|[0-9]{2}/[0-9]{2}/[12][0-9]{3}|[12][0-9]{3}-[0-9]{2}-[0-9]{2})', 1)) AS date_cessation,
    -- Beaucoup d'annonces sont rangées sous « Autre jugement » (surtout depuis 2025, quand les tribunaux judiciaires
    -- ont changé de logiciel) : c'est le début du texte qui dit ce qui s'est passé. Verbe d'abord, puis procédure.
    CASE
        WHEN regexp_matches(left(texte, 300), 'rectifi|reouverture|reprise de la procedure|infirm') THEN 'autre'
        WHEN regexp_matches(left(texte, 120), '^(jugement |ordonnance )?(de |prononcant (la )?|portant )?(la )?clotur') THEN 'cloture'
        WHEN regexp_matches(left(texte, 500), 'conversion.{0,120}en liquidation|liquidation judiciaire[a-z ]{0,40}(sur|par|apres) (la )?(conversion|resolution)|resolution du plan.{0,160}liquidation')
            THEN 'conversion'
        WHEN regexp_matches(left(texte, 300), 'arret(e|ant|er) (un|le) plan de (redressement|sauvegarde|continuation|traitement)') THEN 'plan'
        WHEN regexp_matches(left(texte, 500), 'ouvre les operations de la liquidation|(prononc|ouvr|ouvert)[a-z]*[a-z0-9''’ .,/]{0,60}liquidation judiciaire') THEN 'liquidation'
        WHEN regexp_matches(left(texte, 500), '(prononc|ouvr|ouvert)[a-z]*[a-z0-9''’ .,/]{0,60}redressement') THEN 'redressement'
        WHEN regexp_matches(left(texte, 500), '(prononc|ouvr|ouvert)[a-z]*[a-z''’ ]{0,45}sauvegarde') THEN 'sauvegarde'
    END                                                        AS etape_texte
FROM lu
