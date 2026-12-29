"""
Collecte des ratios financiers calculés sur les bilans publics (dépôts INPI, calculs du ministère du Travail).

    python -m collecte.bilans
"""

from datetime import date

from collecte.outils import DOSSIER_DONNEES, ecrire_parquet, ouvrir, telecharger

ADRESSE = "https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/ratios_inpi_bce/exports/parquet"

REQUETE = """
SELECT
    siren::INTEGER                      AS siren,
    date_cloture_exercice               AS date_cloture,
    type_bilan, confidentiality         AS confidentialite,
    chiffre_d_affaires                  AS ca,
    marge_brute, ebe, ebit, resultat_net,
    taux_d_endettement::FLOAT           AS endettement,
    ratio_de_liquidite::FLOAT           AS liquidite,
    ratio_de_vetuste::FLOAT             AS vetuste,
    autonomie_financiere::FLOAT         AS autonomie,
    poids_bfr_exploitation_sur_ca::FLOAT AS bfr_sur_ca,
    couverture_des_interets::FLOAT      AS couverture_interets,
    caf_sur_ca::FLOAT                   AS caf_sur_ca,
    capacite_de_remboursement::FLOAT    AS capacite_remboursement,
    marge_ebe::FLOAT                    AS marge_ebe,
    resultat_courant_avant_impots_sur_ca::FLOAT AS resultat_sur_ca,
    rotation_des_stocks_jours::FLOAT    AS stocks_jours,
    credit_clients_jours::FLOAT         AS clients_jours,
    credit_fournisseurs_jours::FLOAT    AS fournisseurs_jours
FROM read_parquet([{fichiers}], union_by_name=true)
WHERE siren_valide(siren)
ORDER BY 1, 2
"""


def collecter(sortie=DOSSIER_DONNEES / "bilans.parquet"):
    fichiers = []
    for annee in range(2010, date.today().year + 1):
        params = {"where": f"date_cloture_exercice>=date'{annee}-01-01' and date_cloture_exercice<date'{annee + 1}-01-01'", "limit": -1}
        fichiers.append(telecharger(ADRESSE, f"/tmp/brut/bilans_{annee}.parquet", params))
    con = ouvrir("10GB")
    ecrire_parquet(con, REQUETE.format(fichiers=", ".join(f"'{f}'" for f in fichiers)), sortie)


if __name__ == "__main__":
    collecter()
