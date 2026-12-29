-- Dépôts des comptes : qui dépose, pour quel exercice, et en demandant ou non la confidentialité.
SELECT
    lire_siren(registre)                                        AS siren,
    typeavis                                                    AS type_avis,
    date_a_l_endroit(dateparution, TRY_CAST(right(parution, 4) AS INTEGER)) AS date_parution,
    lire_date(json_extract_string(depot, '$.dateCloture'))      AS date_cloture,
    json_extract_string(depot, '$.typeDepot')                   AS type_depot,
    lower(coalesce(json_extract_string(depot, '$.descriptif'), '')) LIKE '%confidentialit%' AS confidentiel
FROM brut
