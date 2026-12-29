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
-- le numéro 193 de 2012, paru le 5 octobre, y est daté du 10 mai. Le numéro du journal, lui, est juste :
-- environ 250 numéros par an, donc le numéro n sort vers le jour n x 365 / 250.
CREATE OR REPLACE MACRO inverser(d) AS
    CASE WHEN day(d) <= 12 THEN make_date(year(d), day(d), month(d)) END;
CREATE OR REPLACE MACRO ecart_au_numero(d, numero) AS
    abs(dayofyear(d) - numero * 365.0 / 250);
CREATE OR REPLACE MACRO date_a_l_endroit(d, numero) AS
    CASE WHEN inverser(d) IS NOT NULL AND numero BETWEEN 1 AND 260
              AND ecart_au_numero(inverser(d), numero) + 10 < ecart_au_numero(d, numero)
         THEN inverser(d) ELSE d END;
