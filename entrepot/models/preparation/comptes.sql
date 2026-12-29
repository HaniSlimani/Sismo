-- Dépôts de comptes. On écarte les dates de clôture impossibles (exercice clos après son propre dépôt).
SELECT siren, date_parution, date_cloture, confidentiel
FROM {{ source('brut', 'comptes') }}
WHERE date_cloture BETWEEN DATE '2000-01-01' AND date_parution
