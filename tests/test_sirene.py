"""Les requêtes sur SIRENE, essayées sur quatre entreprises inventées."""

from collecte import sirene
from collecte.outils import ecrire_parquet, ouvrir


def test_requetes_sirene(tmp_path):
    con = ouvrir("1GB")
    faux = {
        "unites": """SELECT * FROM (VALUES
            ('111111118', DATE '2015-03-01', 'A', DATE '2018-01-01', 5710, '62.01Z', 'NAFRev2', '62.10Y', 'O', '12', 2024, 'PME', '00012'),
            ('222222226', DATE '2010-01-01', 'C', DATE '2020-06-30', 5499, '43.21A', 'NAFRev2', '43.21Y', 'N', NULL, NULL, NULL, '00010'),
            ('333333334', DATE '2012-01-01', 'A', DATE '2012-01-01', 1000, '47.11B', 'NAFRev2', '47.11Y', 'N', 'NN', NULL, NULL, '00010'),
            ('444444442', DATE '2012-01-01', 'A', DATE '2012-01-01', 6540, '68.20B', 'NAFRev2', '68.20Y', 'N', 'NN', NULL, NULL, '00010'))
            t(siren, dateCreationUniteLegale, etatAdministratifUniteLegale, dateDebut, categorieJuridiqueUniteLegale, activitePrincipaleUniteLegale,
              nomenclatureActivitePrincipaleUniteLegale, activitePrincipaleNAF25UniteLegale, caractereEmployeurUniteLegale, trancheEffectifsUniteLegale,
              anneeEffectifsUniteLegale, categorieEntreprise, nicSiegeUniteLegale)""",
        "periodes": """SELECT * FROM (VALUES
            ('111111118', DATE '2018-01-01', NULL, 'A', '5710', '62.01Z', 'NAFRev2', '00012', true, false, false, 'O'),
            ('111111118', DATE '2015-03-01', DATE '2017-12-31', 'A', '5710', '62.01Z', 'NAFRev2', '00020', false, false, false, 'N'),
            ('222222226', DATE '2000-01-01', DATE '2007-12-31', 'A', '5499', '453A', 'NAF1993', '00010', false, false, false, 'O'),
            ('333333334', DATE '2012-01-01', NULL, 'A', '1000', '47.11B', 'NAFRev2', '00010', false, false, false, 'N'))
            t(siren, dateDebut, dateFin, etatAdministratifUniteLegale, categorieJuridiqueUniteLegale, activitePrincipaleUniteLegale,
              nomenclatureActivitePrincipaleUniteLegale, nicSiegeUniteLegale, changementNicSiegeUniteLegale, changementDenominationUniteLegale,
              changementActivitePrincipaleUniteLegale, caractereEmployeurUniteLegale)""",
        "etablissements": """SELECT * FROM (VALUES
            ('111111118', '00012', '94081', '6', 'RUE', 'DES PEUPLIERS'), ('111111118', '00020', '97411', '1', 'RUE', 'DU PORT'),
            ('222222226', '00010', '2A004', '1', 'RUE', 'DU PORT'), ('333333334', '00010', '75056', NULL, NULL, 'LE BOURG'))
            t(siren, nic, codeCommuneEtablissement, numeroVoieEtablissement, typeVoieEtablissement, libelleVoieEtablissement)""",
        "etablissements_periodes": """SELECT * FROM (VALUES
            ('111111118', '00012', DATE '2018-01-01', NULL, 'A', false, 'O'), ('111111118', '48625', DATE '2018-01-01', NULL, 'F', true, 'N'),
            ('333333334', '00010', DATE '2012-01-01', NULL, 'A', false, 'N'))
            t(siren, nic, dateDebut, dateFin, etatAdministratifEtablissement, changementEtatAdministratifEtablissement, caractereEmployeurEtablissement)""",
    }
    chemins = {nom: tmp_path / f"{nom}.parquet" for nom in faux}
    for nom, requete in faux.items():
        ecrire_parquet(con, requete, chemins[nom])

    sirene.ranger(con, chemins, tmp_path / "sortie")

    lire = lambda requete: con.execute(requete.replace("@", f"{tmp_path}/sortie")).fetchall()  # noqa: E731
    # ni la personne physique (1000) ni la société civile (6540)
    assert lire("SELECT siren, naf, departement FROM '@/societes.parquet'") == [(111111118, "62.01Z", "94"), (222222226, "43.21A", "2A")]
    # la période de 2000 à 2007 est trop ancienne ; le siège change de La Réunion au Val-de-Marne
    assert lire("SELECT siren, year(date_debut), departement FROM '@/periodes.parquet'") == [(111111118, 2015, "974"), (111111118, 2018, "94")]
    assert lire("SELECT count(DISTINCT adresse), max(commune) FROM '@/periodes.parquet'") == [(2, "97411")]
    assert lire("SELECT nic, etat FROM '@/etablissements.parquet'") == [(12, "A"), (48625, "F")]
