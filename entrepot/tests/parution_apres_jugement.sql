-- Une annonce ne peut pas paraître avant le jugement qu'elle annonce.
-- Avec les dates brutes de l'open data, 4 annonces sur 10 de l'année 2012 échouent : c'est ce test qui a révélé
-- les jours et les mois inversés. Après correction, il reste quelques fautes de frappe : on tolère 10 cas pour 1 000.
SELECT year(date_parution) AS annee, count(*) AS total, count(*) FILTER (date_parution < date_jugement) AS avant
FROM {{ source('brut', 'procedures') }}
WHERE date_jugement IS NOT NULL
GROUP BY 1
HAVING count(*) FILTER (date_parution < date_jugement) > greatest(10, 0.01 * count(*))
