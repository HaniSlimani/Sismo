-- Procédures collectives : sauvegarde, redressement, liquidation.
-- Le texte complet du jugement cite des personnes : on en tire deux dates, puis on ne le garde pas.
WITH lu AS (
    SELECT
        id,
        lire_siren(registre)                                   AS siren,
        TRY_CAST(right(parution, 4) AS INTEGER)                AS numero,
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
    id, siren, personne, departement, type_avis, numero, famille, nature,
    date_a_l_endroit(dateparution, numero)                      AS date_parution,
    date_a_l_endroit(dateparution, numero) <> dateparution      AS date_inversee,
    date_jugement,
    -- le jour où l'entreprise a cessé de payer, souvent des mois avant le jugement
    lire_date(regexp_extract(texte,
        'cessation (?:des|de) paiements?.{0,70}?([0-9]{1,2}(?:er)?\s+[a-z]+\s+[12][0-9]{3}|[0-9]{2}/[0-9]{2}/[12][0-9]{3}|[12][0-9]{3}-[0-9]{2}-[0-9]{2})', 1)) AS date_cessation,
    texte LIKE '%prononcant la liquidation judiciaire%'
        OR texte LIKE '%ouverture de la liquidation judiciaire%'
        OR texte LIKE '%ouvrant une procedure de liquidation judiciaire%'
        OR texte LIKE '%ouvre une procedure de liquidation judiciaire%'   AS texte_liquidation,
    texte LIKE '%ouverture d''une procedure de redressement judiciaire%'
        OR texte LIKE '%ouverture de la procedure de redressement judiciaire%'
        OR texte LIKE '%ouvrant une procedure de redressement judiciaire%'
        OR texte LIKE '%ouverture d''un redressement judiciaire%'          AS texte_redressement
FROM lu
