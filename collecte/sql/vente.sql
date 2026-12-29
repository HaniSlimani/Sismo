-- Ventes et cessions de fonds de commerce.
SELECT
    lire_siren(registre)                                        AS siren,
    typeavis                                                    AS type_avis,
    date_a_l_endroit(dateparution, TRY_CAST(right(parution, 4) AS INTEGER)) AS date_parution
FROM brut
