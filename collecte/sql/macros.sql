-- Petites fonctions utilisées par toutes les requêtes de nettoyage.

-- Clé de contrôle du SIREN (formule de Luhn) : écarte les numéros mal recopiés.
CREATE OR REPLACE MACRO siren_valide(s) AS
    list_sum([
        CASE WHEN i % 2 = 0
             THEN (2 * substr(s, i, 1)::INT) // 10 + (2 * substr(s, i, 1)::INT) % 10
             ELSE substr(s, i, 1)::INT END
        FOR i IN range(1, 10)
    ]) % 10 = 0;

-- Le SIREN : 9 chiffres collés, quelque part dans la colonne "registre". Rangé en nombre, plus léger.
CREATE OR REPLACE MACRO neuf_chiffres(registre) AS
    nullif(regexp_extract(registre, '(?:^|[^0-9])([0-9]{9})(?:[^0-9]|$)', 1), '');
CREATE OR REPLACE MACRO lire_siren(registre) AS
    CASE WHEN siren_valide(neuf_chiffres(registre)) THEN neuf_chiffres(registre)::INTEGER END;

-- Mois écrit en toutes lettres -> numéro.
CREATE OR REPLACE MACRO numero_mois(mois) AS
    list_position(['janvier','fevrier','mars','avril','mai','juin','juillet','aout',
                   'septembre','octobre','novembre','decembre'], strip_accents(lower(mois)));

-- Une date dans un texte : 2026-12-10, 01/07/2012, 6 septembre 2012 ou 1er août 2012.
CREATE OR REPLACE MACRO lire_date(texte) AS coalesce(
    TRY_CAST(regexp_extract(texte, '[12][0-9]{3}-[0-9]{2}-[0-9]{2}') AS DATE),
    TRY_CAST(regexp_replace(regexp_extract(texte, '[0-9]{2}/[0-9]{2}/[12][0-9]{3}'),
                            '([0-9]{2})/([0-9]{2})/([0-9]{4})', '\3-\2-\1') AS DATE),
    TRY_CAST(
        regexp_extract(texte, '([0-9]{1,2})(?:er)?\s+([[:alpha:]\x{00C0}-\x{017F}]+)\s+([12][0-9]{3})', 3) || '-' ||
        lpad(numero_mois(regexp_extract(texte, '([0-9]{1,2})(?:er)?\s+([[:alpha:]\x{00C0}-\x{017F}]+)\s+([12][0-9]{3})', 2))::VARCHAR, 2, '0') || '-' ||
        lpad(regexp_extract(texte, '([0-9]{1,2})(?:er)?\s+([[:alpha:]\x{00C0}-\x{017F}]+)\s+([12][0-9]{3})', 1), 2, '0')
    AS DATE)
);

-- La date de parution, remise à l'endroit.
-- De 2009 à 2016, l'open data inverse le jour et le mois de beaucoup de procédures collectives :
-- le numéro 193 de 2012, paru le 5 octobre, y est daté du 10 mai. Le numéro du journal, lui, est juste.
-- "20120193" se lit 2012, numéro 193. Il sort environ 250 numéros par an, donc le numéro n paraît vers le jour n x 365 / 250.
CREATE OR REPLACE MACRO inverser(d) AS
    CASE WHEN day(d) <= 12 THEN make_date(year(d), day(d), month(d)) END;
CREATE OR REPLACE MACRO date_attendue(parution) AS
    make_date(left(parution, 4)::INT, 1, 1) + (right(parution, 4)::INT * 365.0 / 250)::INT;
CREATE OR REPLACE MACRO date_a_l_endroit(d, parution) AS
    CASE WHEN regexp_full_match(parution, '20[0-9]{2}0[0-2][0-9]{2}') AND inverser(d) IS NOT NULL
              AND abs(inverser(d) - date_attendue(parution)) + 10 < abs(d - date_attendue(parution))
         THEN inverser(d) ELSE d END;

-- Que s'est-il passé, d'après le texte du jugement (en minuscules, sans accents) ?
-- Beaucoup d'annonces sont rangées sous « Autre jugement », surtout depuis 2025, quand les tribunaux judiciaires ont changé
-- de logiciel : c'est le début du texte qui le dit. Verbe d'abord, puis procédure. Le site a les mêmes règles (entreprise.js).
CREATE OR REPLACE MACRO etape_du_texte(texte) AS (
    CASE
        WHEN regexp_matches(left(texte, 300), 'rectifi|reouverture|reprise de la procedure|infirm') THEN 'autre'
        WHEN regexp_matches(left(texte, 120), '^(jugement |ordonnance )?(de |prononcant (la )?|portant )?(la )?clotur') THEN 'cloture'
        WHEN regexp_matches(left(texte, 500), 'conversion.{0,120}en liquidation|liquidation judiciaire[a-z ]{0,40}(sur|par|apres) (la )?(conversion|resolution)|resolution du plan.{0,160}liquidation')
            THEN 'conversion'
        WHEN regexp_matches(left(texte, 300), 'arret(e|ant|er) (un|le) plan de (redressement|sauvegarde|continuation|traitement)') THEN 'plan'
        WHEN regexp_matches(left(texte, 500), 'ouvre les operations de la liquidation|(prononc|ouvr|ouvert)[a-z]*[a-z0-9''’ .,/]{0,60}liquidation judiciaire') THEN 'liquidation'
        WHEN regexp_matches(left(texte, 500), '(prononc|ouvr|ouvert)[a-z]*[a-z0-9''’ .,/]{0,60}redressement') THEN 'redressement'
        WHEN regexp_matches(left(texte, 500), '(prononc|ouvr|ouvert)[a-z]*[a-z''’ ]{0,45}sauvegarde') THEN 'sauvegarde'
    END
);
