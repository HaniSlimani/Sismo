-- Une annonce ne peut pas paraître avant le jugement qu'elle annonce.
-- C'est ce test qui a révélé les dates inversées de 2009 à 2016. On tolère 1 faute de frappe pour 1 000 annonces.
WITH compte AS (
    SELECT count(*) AS total,
           count(*) FILTER (date_parution < date_jugement) AS avant
    FROM {{ source('brut', 'procedures') }}
    WHERE date_jugement IS NOT NULL
)
SELECT * FROM compte WHERE avant > total / 1000.0
