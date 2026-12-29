-- Une photo : toutes les sociétés vivantes à une date, décrites avec ce que tout le monde pouvait savoir ce jour-là.
-- Chaque source est coupée à la date de la photo ($photo). Rien de ce qui a été publié après ne passe.
--
-- Les fermetures arrivent souvent au répertoire SIRENE avec un ou deux mois de retard, mais avec leur vraie date.
-- On lit donc le répertoire tel qu'il était trois mois avant ($registre) : à cette distance, il ne bouge presque plus.
--
-- Le script avance par petites tables : la mémoire d'un ordinateur ordinaire suffit.

-- Les sociétés en activité, qui ne sont jamais passées devant le tribunal.
-- On laisse de côté les sociétés fantômes : 440 000 sont « actives » sur le papier, mais leur code d'activité n'a pas bougé
-- depuis avant 2008. Elles ne tombent jamais : les garder ferait paraître le modèle meilleur qu'il n'est.
CREATE OR REPLACE TEMP TABLE vivantes AS
SELECT p.siren, s.date_creation, p.categorie_juridique, p.naf, left(p.naf, 2) AS division, p.departement, p.commune, p.adresse
FROM periodes p
JOIN societes s USING (siren)
WHERE p.date_debut <= $registre AND (p.date_fin IS NULL OR p.date_fin >= $registre) AND p.etat = 'A' AND p.naf IS NOT NULL
  AND s.date_creation <= $registre
  AND NOT EXISTS (SELECT 1 FROM procedures d WHERE d.siren = p.siren AND d.date_parution <= $photo)
QUALIFY row_number() OVER (PARTITION BY p.siren ORDER BY p.date_debut DESC) = 1;

-- Leurs comptes publiés, un exercice par ligne. Le plus récent a le rang 1.
CREATE OR REPLACE TEMP TABLE exercices AS
WITH publies AS (
    SELECT siren, date_cloture, min(date_parution) AS date_publique, bool_and(confidentiel) AS confidentiel
    FROM comptes
    WHERE date_parution <= $photo AND date_cloture > $photo - INTERVAL 10 YEAR AND siren IN (SELECT siren FROM vivantes)
    GROUP BY siren, date_cloture
)
SELECT *, date_diff('day', date_cloture, date_publique) AS delai,
       row_number() OVER (PARTITION BY siren ORDER BY date_cloture DESC) AS rang
FROM publies;

-- La société dépose-t-elle ses comptes à l'heure ? cache-t-elle ses chiffres ?
CREATE OR REPLACE TEMP TABLE signes_comptes AS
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
GROUP BY siren;

-- Les changements publiés : ceux des deux dernières années, et l'habitude sur toute la vie.
CREATE OR REPLACE TEMP TABLE signes_changements AS
WITH publies AS (
    SELECT *, date_parution > $photo - INTERVAL 24 MONTH AS recent
    FROM changements WHERE date_parution <= $photo AND siren IN (SELECT siren FROM vivantes)
)
SELECT siren,
       count(*) FILTER (recent)                                                   AS changements_24m,
       count(*) FILTER (direction AND recent)                                     AS direction_24m,
       count(*) FILTER (direction AND date_parution > $photo - INTERVAL 12 MONTH) AS direction_12m,
       count(*) FILTER (siege AND recent)                                         AS siege_24m,
       count(*) FILTER (capital AND recent)                                       AS capital_24m,
       (count(*) FILTER (capital_baisse AND recent) > 0)::INT                     AS capital_baisse,
       count(*) FILTER (activite AND recent)                                      AS activite_24m,
       count(*) FILTER (nom AND recent)                                           AS nom_24m,
       count(*) FILTER (forme AND recent)                                         AS forme_24m,
       (count(*) FILTER (arret AND recent) > 0)::INT                              AS arret,
       (count(*) FILTER (dissolution AND recent) > 0)::INT                        AS dissolution,
       (count(*) FILTER (fusion AND recent) > 0)::INT                             AS fusion,
       date_diff('month', max(date_parution), $photo)                             AS mois_depuis_changement,
       date_diff('month', max(date_parution) FILTER (direction), $photo)          AS mois_depuis_direction,
       date_diff('month', max(date_parution) FILTER (siege), $photo)              AS mois_depuis_siege,
       count(*) FILTER (direction)                                                AS direction_vie,
       count(*) FILTER (siege)                                                    AS siege_vie
FROM publies
GROUP BY siren;

CREATE OR REPLACE TEMP TABLE signes_registre AS
SELECT siren, coalesce(v.ventes_24m, 0) AS ventes_24m, coalesce(r.radiations_24m, 0) AS radiations_24m, c.capital_depart, c.seul_associe
FROM (SELECT siren FROM vivantes)
LEFT JOIN (SELECT siren, count(*) AS ventes_24m FROM ventes WHERE date_parution <= $photo AND date_parution > $photo - INTERVAL 24 MONTH GROUP BY siren) v USING (siren)
LEFT JOIN (SELECT siren, count(*) AS radiations_24m FROM radiations WHERE date_parution <= $photo AND date_parution > $photo - INTERVAL 24 MONTH GROUP BY siren) r USING (siren)
LEFT JOIN (SELECT siren, arg_min(capital, date_parution) AS capital_depart, max(seul_associe::INT) AS seul_associe FROM creations WHERE date_parution <= $photo GROUP BY siren) c USING (siren);

-- Les établissements ouverts, et ceux ouverts ou fermés dans les deux ans.
-- Il manque exprès « emploie des salariés » : SIRENE réécrit cette information après la chute d'une société. Elle améliorait
-- la note des années passées et abîmait celle de la dernière. Voir modele/fuites.py.
CREATE OR REPLACE TEMP TABLE signes_etablissements AS
SELECT siren,
       count(DISTINCT nic) FILTER (etat = 'A' AND (date_fin IS NULL OR date_fin >= $registre))                    AS etablissements,
       count(DISTINCT nic) FILTER (etat = 'F' AND change_etat AND date_debut > $registre - INTERVAL 24 MONTH)     AS fermetures_24m,
       count(DISTINCT nic) FILTER (etat = 'A' AND change_etat AND date_debut > $registre - INTERVAL 24 MONTH)     AS ouvertures_24m
FROM etablissements
WHERE date_debut <= $registre AND siren IN (SELECT siren FROM vivantes)
GROUP BY siren;

-- Le bilan : utilisable seulement si son dépôt est déjà paru au BODACC. Sinon personne ne pouvait le lire.
-- Et les fichiers de bilans ont du retard : on ne prend que les dépôts parus avant la photo moins ce retard.
CREATE OR REPLACE TEMP TABLE signes_ratios AS
WITH ranges AS (
    SELECT b.*, row_number() OVER (PARTITION BY b.siren ORDER BY b.date_cloture DESC) AS place
    FROM bilans b JOIN exercices d USING (siren, date_cloture)
    WHERE d.date_publique <= $photo - INTERVAL ($retard_ratios) DAY AND b.date_cloture > $photo - INTERVAL 48 MONTH
)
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
FROM ranges a
LEFT JOIN ranges b ON b.siren = a.siren AND b.place = 2
WHERE a.place = 1;

CREATE OR REPLACE TEMP TABLE signes_liasse AS
WITH rangees AS (
    SELECT l.*, row_number() OVER (PARTITION BY l.siren ORDER BY l.date_cloture DESC) AS place
    FROM liasses l JOIN exercices d USING (siren, date_cloture)
    WHERE d.date_publique <= $photo - INTERVAL ($retard_liasses) DAY AND l.date_cloture > $photo - INTERVAL 60 MONTH
),
pertes AS (
    SELECT siren, count(*) FILTER (resultat < 0) AS exercices_en_perte FROM rangees WHERE place <= 3 GROUP BY siren
)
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
FROM rangees a
LEFT JOIN rangees b ON b.siren = a.siren AND b.place = 2
LEFT JOIN pertes p ON p.siren = a.siren
WHERE a.place = 1;

-- Le climat : combien de sociétés du même métier, du même département, de la même commune sont tombées depuis un an ?
CREATE OR REPLACE TEMP TABLE chutes_passees AS
SELECT d.date_parution > $photo - INTERVAL 12 MONTH AS cette_annee, d.date_parution > $photo - INTERVAL 24 MONTH AS deux_ans,
       p.naf, left(p.naf, 2) AS division, p.departement, p.commune, p.adresse
FROM (SELECT siren, min(date_parution) AS date_parution FROM procedures WHERE siren IS NOT NULL AND date_parution <= $photo GROUP BY siren) d
JOIN periodes p ON p.siren = d.siren AND p.date_debut <= d.date_parution AND (p.date_fin IS NULL OR p.date_fin >= d.date_parution)
WHERE d.date_parution > $photo - INTERVAL 36 MONTH;
CREATE OR REPLACE TEMP TABLE chutes AS SELECT * FROM chutes_passees WHERE cette_annee;

-- On ajoute 200 sociétés « moyennes » à chaque groupe : un métier de 10 sociétés ne peut pas avoir un taux de 50 %.
CREATE OR REPLACE TEMP TABLE photo AS
WITH moyenne AS (SELECT (SELECT count(*) FROM chutes) / count(*) AS taux FROM vivantes),
climat_division    AS (SELECT division, (coalesce(any_value(c.n), 0) + 200 * any_value(taux)) / (count(*) + 200) AS climat_division
                       FROM vivantes LEFT JOIN (SELECT division, count(*) AS n FROM chutes GROUP BY 1) c USING (division), moyenne GROUP BY division),
climat_metier      AS (SELECT naf, (coalesce(any_value(c.n), 0) + 200 * any_value(taux)) / (count(*) + 200) AS climat_metier
                       FROM vivantes LEFT JOIN (SELECT naf, count(*) AS n FROM chutes GROUP BY 1) c USING (naf), moyenne GROUP BY naf),
climat_departement AS (SELECT departement, (coalesce(any_value(c.n), 0) + 200 * any_value(taux)) / (count(*) + 200) AS climat_departement
                       FROM vivantes LEFT JOIN (SELECT departement, count(*) AS n FROM chutes GROUP BY 1) c USING (departement), moyenne GROUP BY departement),
climat_commune     AS (SELECT commune, (coalesce(any_value(c.n), 0) + 200 * any_value(taux)) / (count(*) + 200) AS climat_commune
                       FROM vivantes LEFT JOIN (SELECT commune, count(*) AS n FROM chutes GROUP BY 1) c USING (commune), moyenne GROUP BY commune),
-- Le métier va-t-il mieux ou moins bien que l'an dernier ?
tendance_metier    AS (SELECT naf, (count(*) FILTER (cette_annee) + 10) / (count(*) FILTER (deux_ans AND NOT cette_annee) + 10) AS tendance_metier FROM chutes_passees GROUP BY naf),
-- À la même adresse : beaucoup de sociétés (domiciliation) ? des chutes récentes ?
voisinage          AS (SELECT adresse, count(*) - 1 AS voisines, coalesce(any_value(c.n), 0) AS chutes_voisines, coalesce(any_value(c.n3), 0) AS chutes_voisines_3ans
                       FROM vivantes LEFT JOIN (SELECT adresse, count(*) FILTER (cette_annee) AS n, count(*) AS n3 FROM chutes_passees WHERE adresse IS NOT NULL GROUP BY 1) c USING (adresse)
                       WHERE adresse IS NOT NULL GROUP BY adresse)
SELECT
    v.siren,
    $photo                                                   AS photo,
    round(date_diff('day', v.date_creation, $photo) / 365.25, 2)::FLOAT AS age,
    v.categorie_juridique, v.naf, v.division, v.departement,
    c.* EXCLUDE (siren),
    h.* EXCLUDE (siren),
    r.* EXCLUDE (siren),
    e.* EXCLUDE (siren),
    b.* EXCLUDE (siren),
    l.* EXCLUDE (siren),
    cd.climat_division, cm.climat_metier, cdep.climat_departement, cc.climat_commune,
    tm.tendance_metier,
    vo.voisines, vo.chutes_voisines, vo.chutes_voisines_3ans
FROM vivantes v
LEFT JOIN signes_comptes        c    USING (siren)
LEFT JOIN signes_changements    h    USING (siren)
LEFT JOIN signes_registre       r    USING (siren)
LEFT JOIN signes_etablissements e    USING (siren)
LEFT JOIN signes_ratios         b    USING (siren)
LEFT JOIN signes_liasse         l    USING (siren)
LEFT JOIN climat_division       cd   USING (division)
LEFT JOIN climat_metier         cm   USING (naf)
LEFT JOIN tendance_metier       tm   USING (naf)
LEFT JOIN climat_departement    cdep USING (departement)
LEFT JOIN climat_commune        cc   USING (commune)
LEFT JOIN voisinage             vo   USING (adresse);
