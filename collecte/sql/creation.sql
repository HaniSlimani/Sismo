-- Créations et immatriculations : date de début et capital de départ.
SELECT
    lire_siren(registre)                                        AS siren,
    typeavis                                                    AS type_avis,
    familleavis                                                 AS famille,
    date_a_l_endroit(dateparution, TRY_CAST(right(parution, 4) AS INTEGER)) AS date_parution,
    lire_date(json_extract_string(acte, '$.dateCommencementActivite')) AS date_debut_activite,
    TRY_CAST(replace(replace(regexp_extract(listepersonnes,
        '"(?:montantCapital|capitalVariable)"\s*:\s*"?([0-9][0-9 ]*(?:[.,][0-9]+)?)', 1), ' ', ''), ',', '.') AS DOUBLE) AS capital
FROM brut
