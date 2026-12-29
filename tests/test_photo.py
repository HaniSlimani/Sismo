"""La photo ne doit jamais voir le futur."""

from datetime import date

import duckdb
import pytest

from modele.photographier import AVEC_REPONSE, photographier

SCHEMA = """
CREATE TABLE societes (siren INT, date_creation DATE);
CREATE TABLE periodes (siren INT, date_debut DATE, date_fin DATE, etat VARCHAR, categorie_juridique SMALLINT, naf VARCHAR, employeur VARCHAR, departement VARCHAR);
CREATE TABLE etablissements (siren INT, nic INT, date_debut DATE, date_fin DATE, etat VARCHAR, change_etat BOOLEAN, employeur VARCHAR);
CREATE TABLE procedures (siren INT, date_parution DATE, date_jugement DATE);
CREATE TABLE defaillances (siren INT, date_jugement DATE);
CREATE TABLE comptes (siren INT, date_parution DATE, date_cloture DATE, confidentiel BOOLEAN);
CREATE TABLE changements (siren INT, date_parution DATE, direction BOOLEAN, siege BOOLEAN, capital BOOLEAN, capital_baisse BOOLEAN, capitaux_perdus BOOLEAN,
                          activite BOOLEAN, nom BOOLEAN, forme BOOLEAN, arret BOOLEAN, dissolution BOOLEAN, fusion BOOLEAN);
CREATE TABLE creations (siren INT, date_parution DATE, capital DOUBLE);
CREATE TABLE radiations (siren INT, date_parution DATE);
CREATE TABLE ventes (siren INT, date_parution DATE);
CREATE TABLE bilans (siren INT, date_cloture DATE, type_bilan VARCHAR, ca BIGINT, resultat_net BIGINT, ebe BIGINT, autonomie FLOAT, endettement FLOAT, liquidite FLOAT,
                     vetuste FLOAT, bfr_sur_ca FLOAT, couverture_interets FLOAT, caf_sur_ca FLOAT, capacite_remboursement FLOAT, marge_ebe FLOAT, resultat_sur_ca FLOAT,
                     stocks_jours FLOAT, clients_jours FLOAT, fournisseurs_jours FLOAT);

-- 1 : tombe en juin 2024 | 2 : va bien | 3 : passée au tribunal en 2020 | 4 : créée après la photo | 5 : jugée avant la photo, annoncée après
INSERT INTO societes VALUES (1, '2018-01-01'), (2, '2010-06-01'), (3, '2015-01-01'), (4, '2024-02-01'), (5, '2019-01-01');
INSERT INTO periodes SELECT siren, date_creation, NULL, 'A', 5710, '56.10A', 'O', '94' FROM societes;
INSERT INTO etablissements SELECT siren, 1, date_creation, NULL, 'A', true, 'O' FROM societes;
INSERT INTO etablissements VALUES (1, 2, '2024-03-01', NULL, 'F', true, 'N');
INSERT INTO procedures VALUES (1, '2024-06-20', '2024-06-12'), (3, '2020-03-01', '2020-02-20'), (5, '2024-01-05', '2023-12-28');
INSERT INTO defaillances VALUES (1, '2024-06-12'), (3, '2020-02-20'), (5, '2023-12-28');
INSERT INTO comptes VALUES (1, '2022-07-10', '2021-12-31', false), (1, '2024-02-10', '2022-12-31', true), (2, '2023-07-01', '2022-12-31', false);
INSERT INTO changements VALUES (1, '2023-10-01', true, false, false, false, false, false, false, false, false, false, false),
                               (1, '2024-04-01', true, true, false, false, false, false, false, false, false, false, false);
INSERT INTO creations VALUES (1, '2018-01-15', 1000);
INSERT INTO bilans (siren, date_cloture, type_bilan, ca, autonomie) VALUES (1, '2021-12-31', 'S', 100000, 20), (1, '2022-12-31', 'S', 60000, -5), (2, '2022-12-31', 'C', 500000, 40);
"""


@pytest.fixture
def con():
    con = duckdb.connect()
    con.execute(SCHEMA)
    return con


def lignes(con, requete="SELECT * FROM photo ORDER BY siren"):
    curseur = con.execute(requete)
    noms = [c[0] for c in curseur.description]
    return {ligne[noms.index("siren")]: dict(zip(noms, ligne, strict=True)) for ligne in curseur.fetchall()}


def test_population(con):
    photographier(con, date(2023, 12, 31))
    assert set(lignes(con)) == {1, 2, 5}  # 3 déjà passée au tribunal, 4 pas encore née


def test_reponse(con):
    photographier(con, date(2023, 12, 31))
    r = lignes(con, AVEC_REPONSE)
    assert set(r) == {1, 2}  # 5 était déjà tombée le jour de la photo
    assert r[1]["tombe_12m"] and not r[2]["tombe_12m"]


def test_comptes_connus_le_jour_meme(con):
    photographier(con, date(2023, 12, 31))
    r = lignes(con)
    # les comptes 2022 de la société 1 ne paraissent qu'en février 2024 : la photo ne connaît que ceux de 2021
    assert (r[1]["mois_depuis_cloture"], r[1]["comptes_caches"], r[1]["ca"], r[1]["autonomie"]) == (24, 0, 100000, 20)
    assert (r[2]["mois_depuis_cloture"], r[2]["ca"]) == (12, 500000)
    assert (r[1]["direction_24m"], r[1]["siege_24m"], r[1]["capital_depart"]) == (1, 0, 1000)


def test_le_futur_ne_change_rien(con):
    """La même photo, avec ou sans ce qui a été publié après, doit être identique."""
    photographier(con, date(2023, 12, 31))
    avec = lignes(con)
    for table in ("procedures", "comptes", "changements", "creations", "radiations", "ventes"):
        con.execute(f"DELETE FROM {table} WHERE date_parution > DATE '2023-12-31'")
    con.execute("DELETE FROM etablissements WHERE date_debut > DATE '2023-12-31'")
    photographier(con, date(2023, 12, 31))
    assert lignes(con) == avec
