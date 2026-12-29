-- Ratios financiers. Un bilan daté du futur est une faute de saisie, et une société peut avoir deux bilans le même jour :
-- on garde le plus complet.
SELECT *
FROM {{ source('brut', 'bilans') }}
WHERE date_cloture <= current_date
QUALIFY row_number() OVER (PARTITION BY siren, date_cloture, type_bilan = 'K' ORDER BY type_bilan, ca DESC NULLS LAST) = 1
