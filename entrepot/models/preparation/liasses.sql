-- Le détail des bilans, ramené à la taille de l'entreprise : chaque poste divisé par le total du bilan.
SELECT
    siren, date_cloture, type_bilan,
    total_bilan, produits, resultat, capitaux_propres, capital, effectif,
    capitaux_propres / total_bilan                         AS fonds_propres,
    pertes_reportees / total_bilan                         AS pertes_reportees,
    resultat / total_bilan                                 AS rentabilite,
    resultat_exploitation / total_bilan                    AS exploitation,
    tresorerie / total_bilan                               AS tresorerie,
    dettes_bancaires / total_bilan                         AS dettes_bancaires,
    decouvert / total_bilan                                AS decouvert,
    comptes_associes / total_bilan                         AS comptes_associes,
    fournisseurs / total_bilan                             AS dettes_fournisseurs,
    dettes_fiscales_sociales / total_bilan                 AS dettes_fiscales_sociales,
    autres_dettes / total_bilan                            AS autres_dettes,
    provisions / total_bilan                               AS provisions,
    clients / total_bilan                                  AS clients,
    interets / total_bilan                                 AS interets,
    CASE WHEN dettes_un_an > 0 THEN actif_circulant / dettes_un_an END                       AS couverture_un_an,
    -- plusieurs mois d'impôts et de cotisations en attente : signe classique d'un retard de paiement
    CASE WHEN salaires::BIGINT + charges_sociales > 0 THEN dettes_fiscales_sociales / (salaires::BIGINT + charges_sociales) END AS retard_fiscal_social,
    CASE WHEN produits > 0 THEN 365.0 * fournisseurs / produits END                          AS delai_fournisseurs,
    CASE WHEN capital > 0 THEN (capitaux_propres < capital / 2)::INT END                     AS capital_mange
FROM {{ source('brut', 'liasses') }}
WHERE total_bilan > 0
