-- Une photo : toutes les sociétés vivantes à une date, décrites avec ce que tout le monde pouvait savoir ce jour-là.
-- Chaque source est d'abord coupée à la date de la photo. Rien de ce qui a été publié après ne passe.
-- Les fermetures arrivent souvent au répertoire SIRENE avec un ou deux mois de retard, mais avec leur vraie date.
-- On lit donc le répertoire tel qu'il était $retard_sirene jours avant la photo : à cette distance, il ne bouge presque plus.
WITH
passe_procedures  AS (SELECT * FROM procedures  WHERE siren IS NOT NULL AND date_parution <= $photo),
passe_comptes     AS (SELECT * FROM comptes     WHERE date_parution <= $photo AND date_cloture <= $photo),
passe_changements AS (SELECT * FROM changements WHERE date_parution <= $photo AND date_parution > $photo - INTERVAL 24 MONTH),
passe_radiations  AS (SELECT * FROM radiations  WHERE date_parution <= $photo AND date_parution > $photo - INTERVAL 24 MONTH),
passe_ventes      AS (SELECT * FROM ventes      WHERE date_parution <= $photo AND date_parution > $photo - INTERVAL 24 MONTH),
passe_creations   AS (SELECT * FROM creations   WHERE date_parution <= $photo),
registre          AS (SELECT $photo - INTERVAL ($retard_sirene) DAY AS jour),

-- Les sociétés en activité ce jour-là, qui ne sont jamais passées devant le tribunal.
vivantes AS (
    SELECT p.siren, s.date_creation, p.categorie_juridique, p.naf, left(p.naf, 2) AS division, p.departement, p.commune, p.adresse
    FROM periodes p
    JOIN societes s USING (siren)
    JOIN registre r ON p.date_debut <= r.jour AND (p.date_fin IS NULL OR p.date_fin >= r.jour) AND s.date_creation <= r.jour
    WHERE p.etat = 'A'
      AND NOT EXISTS (SELECT 1 FROM passe_procedures d WHERE d.siren = p.siren)
    QUALIFY row_number() OVER (PARTITION BY p.siren ORDER BY p.date_debut DESC) = 1
),

-- Les comptes : la société dépose-t-elle à l'heure ? cache-t-elle ses chiffres ?
exercices AS (
    SELECT siren, date_cloture, min(date_parution) AS date_publique,
           date_diff('day', date_cloture, min(date_parution)) AS delai,
           bool_and(confidentiel)                             AS confidentiel,
           row_number() OVER (PARTITION BY siren ORDER BY date_cloture DESC) AS rang
    FROM passe_comptes
    GROUP BY siren, date_cloture
),
signes_comptes AS (
    SELECT siren,
           date_diff('month', max(date_cloture), $photo)                              AS mois_depuis_cloture,
           max(delai) FILTER (rang = 1)                                               AS delai_depot,
           -- plus en retard que d'habitude ?
           max(delai) FILTER (rang = 1) - avg(delai) FILTER (rang BETWEEN 2 AND 5)    AS retard_inhabituel,
           bool_or(confidentiel) FILTER (rang = 1)::INT                               AS comptes_caches,
           -- montrait ses comptes l'an dernier, les cache cette année ?
           (bool_or(confidentiel) FILTER (rang = 1) AND NOT bool_or(confidentiel) FILTER (rang = 2))::INT AS se_cache,
           count(*) FILTER (date_cloture > $photo - INTERVAL 66 MONTH)                AS exercices_deposes
    FROM exercices
    GROUP BY siren
),

-- Les changements publiés depuis deux ans.
signes_changements AS (
    SELECT siren,
           count(*)                                                                   AS changements_24m,
           count(*) FILTER (direction)                                                AS direction_24m,
           count(*) FILTER (direction AND date_parution > $photo - INTERVAL 12 MONTH) AS direction_12m,
           count(*) FILTER (siege)                                                    AS siege_24m,
           count(*) FILTER (capital)                                                  AS capital_24m,
           max(capital_baisse)::INT                                                   AS capital_baisse,
           count(*) FILTER (activite)                                                 AS activite_24m,
           count(*) FILTER (nom)                                                      AS nom_24m,
           count(*) FILTER (forme)                                                    AS forme_24m,
           max(arret)::INT                                                            AS arret,
           max(dissolution)::INT                                                      AS dissolution,
           max(fusion)::INT                                                           AS fusion,
           date_diff('month', max(date_parution), $photo)                             AS mois_depuis_changement
    FROM passe_changements
    GROUP BY siren
),
signes_ventes     AS (SELECT siren, count(*) AS ventes_24m FROM passe_ventes GROUP BY siren),
signes_radiations AS (SELECT siren, count(*) AS radiations_24m FROM passe_radiations GROUP BY siren),
signes_creation   AS (SELECT siren, arg_min(capital, date_parution) AS capital_depart, max(seul_associe::INT) AS seul_associe FROM passe_creations GROUP BY siren),

-- Les établissements ouverts, ceux fermés dans les deux ans, et s'il y a des salariés quelque part.
signes_etablissements AS (
    SELECT siren,
           count(DISTINCT nic) FILTER (etat = 'A' AND (date_fin IS NULL OR date_fin >= r.jour))                    AS etablissements,
           count(DISTINCT nic) FILTER (etat = 'F' AND change_etat AND date_debut > r.jour - INTERVAL 24 MONTH)     AS fermetures_24m,
           count(DISTINCT nic) FILTER (etat = 'A' AND change_etat AND date_debut > r.jour - INTERVAL 24 MONTH)     AS ouvertures_24m,
           max((etat = 'A' AND employeur = 'O' AND (date_fin IS NULL OR date_fin >= r.jour))::INT)                 AS employeur
    FROM etablissements
    JOIN registre r ON date_debut <= r.jour
    GROUP BY siren
),

-- Le bilan : utilisable seulement si son dépôt est déjà paru au BODACC. Sinon personne ne pouvait le lire.
-- Et les fichiers de bilans ont du retard : on ne prend que les dépôts parus avant la photo moins ce retard.
ratios_ranges AS (
    SELECT b.*, row_number() OVER (PARTITION BY b.siren ORDER BY b.date_cloture DESC) AS rang
    FROM bilans b JOIN exercices d USING (siren, date_cloture)
    WHERE d.date_publique <= $photo - INTERVAL ($retard_ratios) DAY AND b.date_cloture > $photo - INTERVAL 48 MONTH
),
signes_ratios AS (
    SELECT a.siren,
           date_diff('month', a.date_cloture, $photo)       AS age_bilan,
           (a.type_bilan = 'C')::INT                        AS bilan_complet,
           a.resultat_cache::INT                            AS resultat_cache,
           a.ca, a.resultat_net, a.ebe,
           a.autonomie, a.endettement, a.liquidite, a.vetuste, a.bfr_sur_ca, a.couverture_interets, a.caf_sur_ca,
           a.capacite_remboursement, a.marge_ebe, a.resultat_sur_ca, a.stocks_jours, a.clients_jours, a.fournisseurs_jours,
           CASE WHEN b.ca > 0 THEN a.ca / b.ca - 1 END      AS evolution_ca,
           a.autonomie - b.autonomie                        AS evolution_autonomie,
           a.marge_ebe - b.marge_ebe                        AS evolution_marge
    FROM ratios_ranges a
    LEFT JOIN ratios_ranges b ON b.siren = a.siren AND b.rang = 2
    WHERE a.rang = 1
),
liasses_rangees AS (
    SELECT l.*, row_number() OVER (PARTITION BY l.siren ORDER BY l.date_cloture DESC) AS rang
    FROM liasses l JOIN exercices d USING (siren, date_cloture)
    WHERE d.date_publique <= $photo - INTERVAL ($retard_liasses) DAY AND l.date_cloture > $photo - INTERVAL 60 MONTH
),
pertes AS (
    SELECT siren, count(*) FILTER (resultat < 0) AS exercices_en_perte FROM liasses_rangees WHERE rang <= 3 GROUP BY siren
),
signes_liasse AS (
    SELECT a.siren,
           date_diff('month', a.date_cloture, $photo)       AS l_age,
           ln(a.total_bilan)                                AS l_taille,
           a.fonds_propres        AS l_fonds_propres,        a.pertes_reportees   AS l_pertes_reportees,
           a.rentabilite          AS l_rentabilite,          a.exploitation       AS l_exploitation,
           a.tresorerie           AS l_tresorerie,           a.dettes_bancaires   AS l_dettes_bancaires,
           a.decouvert            AS l_decouvert,            a.comptes_associes   AS l_comptes_associes,
           a.dettes_fournisseurs  AS l_dettes_fournisseurs,  a.dettes_fiscales_sociales AS l_dettes_fiscales_sociales,
           a.autres_dettes        AS l_autres_dettes,        a.provisions         AS l_provisions,
           a.clients              AS l_clients,              a.interets           AS l_interets,
           a.couverture_un_an     AS l_couverture_un_an,     a.retard_fiscal_social AS l_retard_fiscal_social,
           a.delai_fournisseurs   AS l_delai_fournisseurs,   a.capital_mange      AS l_capital_mange,
           a.effectif             AS l_effectif,             p.exercices_en_perte AS l_exercices_en_perte,
           a.total_bilan / b.total_bilan - 1                AS l_evolution_taille,
           a.fonds_propres - b.fonds_propres                AS l_evolution_fonds_propres,
           a.tresorerie - b.tresorerie                      AS l_evolution_tresorerie,
           CASE WHEN b.produits > 0 THEN a.produits / b.produits - 1 END AS l_evolution_produits
    FROM liasses_rangees a
    LEFT JOIN liasses_rangees b ON b.siren = a.siren AND b.rang = 2
    LEFT JOIN pertes p ON p.siren = a.siren
    WHERE a.rang = 1
),

-- Le climat : combien de sociétés du même métier, du même département, de la même commune sont tombées depuis un an ?
-- On ajoute 200 sociétés « moyennes » à chaque groupe : un métier de 10 sociétés ne peut pas avoir un taux de 50 %.
chutes AS (
    SELECT p.naf, left(p.naf, 2) AS division, p.departement, p.commune, p.adresse
    FROM (SELECT siren, min(date_parution) AS date_parution FROM passe_procedures GROUP BY siren) d
    JOIN periodes p ON p.siren = d.siren AND p.date_debut <= d.date_parution AND (p.date_fin IS NULL OR p.date_fin >= d.date_parution)
    WHERE d.date_parution > $photo - INTERVAL 12 MONTH
),
moyenne           AS (SELECT (SELECT count(*) FROM chutes) / count(*) AS taux FROM vivantes),
climat_division   AS (SELECT division, (coalesce(c.n, 0) + 200 * taux) / (count(*) + 200) AS climat_division
                      FROM vivantes LEFT JOIN (SELECT division, count(*) AS n FROM chutes GROUP BY 1) c USING (division), moyenne GROUP BY division, c.n, taux),
climat_metier     AS (SELECT naf, (coalesce(c.n, 0) + 200 * taux) / (count(*) + 200) AS climat_metier
                      FROM vivantes LEFT JOIN (SELECT naf, count(*) AS n FROM chutes GROUP BY 1) c USING (naf), moyenne GROUP BY naf, c.n, taux),
climat_departement AS (SELECT departement, (coalesce(c.n, 0) + 200 * taux) / (count(*) + 200) AS climat_departement
                      FROM vivantes LEFT JOIN (SELECT departement, count(*) AS n FROM chutes GROUP BY 1) c USING (departement), moyenne GROUP BY departement, c.n, taux),
climat_commune    AS (SELECT commune, (coalesce(c.n, 0) + 200 * taux) / (count(*) + 200) AS climat_commune
                      FROM vivantes LEFT JOIN (SELECT commune, count(*) AS n FROM chutes GROUP BY 1) c USING (commune), moyenne GROUP BY commune, c.n, taux),
-- À la même adresse : beaucoup de sociétés (domiciliation) ? des chutes récentes ?
voisinage         AS (SELECT adresse, count(*) - 1 AS voisines, coalesce(any_value(c.n), 0) AS chutes_voisines
                      FROM vivantes LEFT JOIN (SELECT adresse, count(*) AS n FROM chutes WHERE adresse IS NOT NULL GROUP BY 1) c USING (adresse)
                      WHERE adresse IS NOT NULL GROUP BY adresse)

SELECT
    v.siren,
    $photo                                                   AS photo,
    round(date_diff('day', v.date_creation, $photo) / 365.25, 2)::FLOAT AS age,
    v.categorie_juridique, v.naf, v.division, v.departement,
    c.* EXCLUDE (siren),
    h.* EXCLUDE (siren),
    coalesce(ve.ventes_24m, 0)                               AS ventes_24m,
    coalesce(r.radiations_24m, 0)                            AS radiations_24m,
    cr.capital_depart, cr.seul_associe,
    e.* EXCLUDE (siren),
    b.* EXCLUDE (siren),
    l.* EXCLUDE (siren),
    cd.climat_division, cm.climat_metier, cdep.climat_departement, cc.climat_commune,
    vo.voisines, vo.chutes_voisines
FROM vivantes v
LEFT JOIN signes_comptes        c  USING (siren)
LEFT JOIN signes_changements    h  USING (siren)
LEFT JOIN signes_ventes         ve USING (siren)
LEFT JOIN signes_radiations     r  USING (siren)
LEFT JOIN signes_creation       cr USING (siren)
LEFT JOIN signes_etablissements e  USING (siren)
LEFT JOIN signes_ratios         b  USING (siren)
LEFT JOIN signes_liasse         l  USING (siren)
LEFT JOIN climat_division       cd USING (division)
LEFT JOIN climat_metier         cm USING (naf)
LEFT JOIN climat_departement    cdep USING (departement)
LEFT JOIN climat_commune        cc USING (commune)
LEFT JOIN voisinage             vo USING (adresse)
