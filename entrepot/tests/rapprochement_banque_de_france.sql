-- Nos totaux doivent retomber sur ceux de la Banque de France, à 3 % près, pour chaque période publiée.
SELECT r.fin_periode, r.cumul_12_mois AS officiel, count(o.id) AS compte
FROM {{ ref('ref_banque_de_france') }} r
LEFT JOIN {{ ref('ouvertures') }} o
       ON o.date_jugement > r.fin_periode - INTERVAL 12 MONTH AND o.date_jugement <= r.fin_periode
WHERE r.code_secteur = 'ENSEMBLE'
GROUP BY ALL
HAVING abs(count(o.id) - r.cumul_12_mois) > 0.03 * r.cumul_12_mois
