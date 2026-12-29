-- Ratios financiers des bilans publics.
-- Quand le compte de résultat est confidentiel, le fichier écrit 0 au lieu de laisser vide : un chiffre d'affaires de 0 €
-- voudrait dire « aucune vente », alors qu'on ne sait pas. On remet du vide.
WITH choisis AS (
    -- un bilan daté du futur est une faute de saisie ; deux bilans pour le même exercice : on garde le plus complet
    SELECT *, confidentialite LIKE 'Partiellement%' AS resultat_cache
    FROM {{ source('brut', 'bilans') }}
    WHERE date_cloture <= current_date AND type_bilan <> 'K'
    QUALIFY row_number() OVER (PARTITION BY siren, date_cloture ORDER BY type_bilan, ca DESC NULLS LAST) = 1
)
SELECT
    siren, date_cloture, type_bilan, resultat_cache,
    CASE WHEN NOT resultat_cache THEN ca END                                AS ca,
    CASE WHEN NOT resultat_cache THEN ebe END                               AS ebe,
    CASE WHEN type_bilan = 'C' OR NOT resultat_cache THEN resultat_net END  AS resultat_net,
    nullif(autonomie, 0)                                                    AS autonomie,
    CASE WHEN autonomie <> 0 THEN endettement END                           AS endettement,
    nullif(liquidite, 0)                                                    AS liquidite,
    vetuste, bfr_sur_ca,
    CASE WHEN NOT resultat_cache THEN couverture_interets END               AS couverture_interets,
    caf_sur_ca,
    CASE WHEN NOT resultat_cache THEN capacite_remboursement END            AS capacite_remboursement,
    marge_ebe, resultat_sur_ca, stocks_jours, clients_jours, fournisseurs_jours
FROM choisis
