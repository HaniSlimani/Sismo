-- Un jour par ligne, de 2008 à la fin de l'année en cours.
SELECT
    jour::DATE                              AS jour,
    year(jour)                              AS annee,
    month(jour)                             AS mois,
    date_trunc('month', jour)::DATE         AS debut_mois,
    quarter(jour)                           AS trimestre,
    dayofyear(jour)                         AS jour_annee,
    isodow(jour)                            AS jour_semaine,
    ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'][month(jour)] AS nom_mois,
    jour <= current_date                    AS passe
FROM generate_series(DATE '{{ var("premier_jour") }}', make_date(year(current_date), 12, 31), INTERVAL 1 DAY) t(jour)
