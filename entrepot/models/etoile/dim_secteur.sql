SELECT code_secteur, secteur, secteur_court FROM {{ ref('ref_secteurs') }}
