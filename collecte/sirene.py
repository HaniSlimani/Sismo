"""
Collecte du répertoire SIRENE (INSEE) : toutes les entreprises de France et leur histoire.

    python -m collecte.sirene

On ne garde que les sociétés commerciales (catégorie juridique 5xxx : SARL, SAS, SA...).
Les entrepreneurs individuels sont des personnes : leurs données ne servent pas ici.
"""

from collecte.outils import DOSSIER_DONNEES, dire, ecrire_parquet, ouvrir, telecharger

# adresses stables de data.gouv.fr : elles renvoient toujours au fichier du mois
FICHIERS = {
    "unites": "350182c9-148a-46e0-8389-76c2ec1374a3",
    "periodes": "1b9290ed-d0bc-461f-ba31-0250a99cc140",
    "etablissements": "a29c1297-1f92-4e2a-8f6b-8c902ce96c5f",
    "etablissements_periodes": "2b3a0c79-f97b-46b8-ac02-8be6c1f01a8c",
}

DEPARTEMENT = "CASE WHEN codeCommuneEtablissement LIKE '97%' THEN left(codeCommuneEtablissement, 3) ELSE left(codeCommuneEtablissement, 2) END"

# L'adresse sert seulement à savoir combien de sociétés partagent la même : on garde un numéro, pas le texte.
ADRESSE = """CASE WHEN libelleVoieEtablissement IS NOT NULL AND numeroVoieEtablissement IS NOT NULL
             THEN hash(codeCommuneEtablissement, numeroVoieEtablissement, typeVoieEtablissement, libelleVoieEtablissement) END"""

SOCIETES = """
SELECT
    u.siren::INTEGER                          AS siren,
    dateCreationUniteLegale                   AS date_creation,
    etatAdministratifUniteLegale              AS etat,
    dateDebut                                 AS date_etat,
    categorieJuridiqueUniteLegale::SMALLINT   AS categorie_juridique,
    activitePrincipaleUniteLegale             AS naf,
    nomenclatureActivitePrincipaleUniteLegale AS nomenclature,
    activitePrincipaleNAF25UniteLegale        AS naf25,
    trancheEffectifsUniteLegale               AS tranche_effectif,
    anneeEffectifsUniteLegale::SMALLINT       AS annee_effectif,
    categorieEntreprise                       AS categorie_entreprise,
    e.departement                             AS departement
FROM '{unites}' u
LEFT JOIN sieges e ON e.siren = u.siren AND e.nic = u.nicSiegeUniteLegale
WHERE categorieJuridiqueUniteLegale BETWEEN 5000 AND 5999
ORDER BY 1
"""

PERIODES = """
SELECT
    p.siren::INTEGER                             AS siren,
    dateDebut                                    AS date_debut,
    dateFin                                      AS date_fin,
    etatAdministratifUniteLegale                 AS etat,
    TRY_CAST(categorieJuridiqueUniteLegale AS SMALLINT) AS categorie_juridique,
    CASE WHEN nomenclatureActivitePrincipaleUniteLegale NOT IN ('NAP', 'NAFRev1', 'NAF1993') THEN activitePrincipaleUniteLegale END AS naf,
    nicSiegeUniteLegale::INTEGER                 AS nic_siege,
    changementNicSiegeUniteLegale                AS change_siege,
    changementDenominationUniteLegale            AS change_nom,
    changementActivitePrincipaleUniteLegale      AS change_activite,
    e.departement                                AS departement,
    e.commune                                    AS commune,
    e.adresse                                    AS adresse
FROM '{periodes}' p
JOIN societes s ON s.siren = p.siren::INTEGER
LEFT JOIN sieges e ON e.siren = p.siren AND e.nic = p.nicSiegeUniteLegale
WHERE dateFin IS NULL OR dateFin >= DATE '2009-01-01'
ORDER BY 1, 2
"""

ETABLISSEMENTS = """
SELECT
    p.siren::INTEGER                AS siren,
    p.nic::INTEGER                  AS nic,
    dateDebut                       AS date_debut,
    dateFin                         AS date_fin,
    etatAdministratifEtablissement  AS etat,
    changementEtatAdministratifEtablissement AS change_etat,
    caractereEmployeurEtablissement AS employeur
FROM '{etablissements_periodes}' p
JOIN societes s ON s.siren = p.siren::INTEGER
WHERE dateFin IS NULL OR dateFin >= DATE '2009-01-01'
ORDER BY 1, 2, 3
"""


def ranger(con, chemins, sortie):
    """Tire des quatre gros fichiers les trois tables utiles."""
    con.execute(f"""CREATE OR REPLACE TABLE sieges AS
                    SELECT siren, nic, {DEPARTEMENT} AS departement, codeCommuneEtablissement AS commune, {ADRESSE} AS adresse
                    FROM '{chemins['etablissements']}'
                    WHERE siren IN (SELECT siren FROM '{chemins['unites']}' WHERE categorieJuridiqueUniteLegale BETWEEN 5000 AND 5999)""")
    ecrire_parquet(con, SOCIETES.format(**chemins), sortie / "societes.parquet")
    con.execute(f"CREATE OR REPLACE TABLE societes AS SELECT siren FROM '{sortie}/societes.parquet'")
    ecrire_parquet(con, PERIODES.format(**chemins), sortie / "periodes.parquet")
    con.execute("DROP TABLE sieges")
    ecrire_parquet(con, ETABLISSEMENTS.format(**chemins), sortie / "etablissements.parquet")


def collecter(sortie=DOSSIER_DONNEES / "sirene"):
    chemins = {}
    for nom, ident in FICHIERS.items():
        chemins[nom] = telecharger(f"https://www.data.gouv.fr/api/1/datasets/r/{ident}", f"/tmp/brut/sirene_{nom}.parquet")
        dire(f"{nom} téléchargé, {chemins[nom].stat().st_size / 1e6:.0f} Mo")
    ranger(ouvrir("11GB"), chemins, sortie)
    for chemin in chemins.values():
        chemin.unlink()


if __name__ == "__main__":
    collecter()
