SELECT code_departement, departement, region FROM {{ ref('ref_departements') }}
UNION ALL SELECT 'XX', 'Inconnu', 'Inconnue'
