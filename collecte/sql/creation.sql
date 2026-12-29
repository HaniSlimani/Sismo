-- Créations et immatriculations : date de début, capital de départ, et si la société n'a qu'un associé.
SELECT
    lire_siren(registre)                                        AS siren,
    typeavis                                                    AS type_avis,
    familleavis                                                 AS famille,
    date_a_l_endroit(dateparution, parution) AS date_parution,
    lire_date(json_extract_string(acte, '$.dateCommencementActivite')) AS date_debut_activite,
    TRY_CAST(replace(replace(regexp_extract(listepersonnes,
        '"(?:montantCapital|capitalVariable)"\s*:\s*"?([0-9][0-9 ]*(?:[.,][0-9]+)?)', 1), ' ', ''), ',', '.') AS DOUBLE) AS capital,
    regexp_matches(lower(strip_accents(regexp_extract(listepersonnes, '"formeJuridique"\s*:\s*"([^"]*)"', 1))), 'associe unique|unipersonnelle') AS seul_associe
FROM brut
