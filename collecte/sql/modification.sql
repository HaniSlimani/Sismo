-- Changements dans la vie de l'entreprise : direction, siège, capital, activité...
WITH lu AS (
    SELECT
        lire_siren(registre) AS siren,
        typeavis             AS type_avis,
        date_a_l_endroit(dateparution, TRY_CAST(right(parution, 4) AS INTEGER)) AS date_parution,
        lower(strip_accents(coalesce(json_extract_string(modificationsgenerales, '$.descriptif'), ''))) AS texte
    FROM brut
)
SELECT
    siren, type_avis, date_parution,
    regexp_matches(texte, 'administration|representant|dirigeant|gerant|president|direction') AS direction,
    regexp_matches(texte, 'siege')                                                          AS siege,
    regexp_matches(texte, 'capital')                                                        AS capital,
    regexp_matches(texte, 'capital.{0,30}(reduction|diminution)|(reduction|diminution).{0,30}capital') AS capital_baisse,
    regexp_matches(texte, 'moitie du capital|capitaux propres|actif net')                   AS capitaux_perdus,
    regexp_matches(texte, 'activite') AND NOT regexp_matches(texte, 'cessation d.activite|cessation totale|sans activite|mise en sommeil|suspension') AS activite,
    regexp_matches(texte, 'denomination|nom commercial|sigle|enseigne')                     AS nom,
    regexp_matches(texte, 'forme juridique|transformation')                                 AS forme,
    regexp_matches(texte, 'cessation|sommeil|sans activite|suspension')                     AS arret,
    regexp_matches(texte, 'dissolution|liquidateur|liquidation amiable')                    AS dissolution,
    regexp_matches(texte, 'fusion|scission|apport partiel|transmission universelle')        AS fusion,
    texte
FROM lu
