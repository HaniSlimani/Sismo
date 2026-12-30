"""La survie par métier et la suite des redressements, vérifiées à la main sur quelques sociétés inventées."""

from datetime import date

import duckdb
import pytest

from modele import survie

FIN = date(2026, 12, 28)


@pytest.fixture
def base(monkeypatch):
    monkeypatch.setattr(survie, "MINIMUM", 1)
    con = duckdb.connect()
    con.execute("CREATE TABLE societes (siren INT, date_creation DATE, etat TEXT, date_etat DATE, categorie_juridique INT)")
    con.execute("CREATE TABLE periodes (siren INT, naf TEXT, date_debut DATE)")
    con.execute("CREATE TABLE procedures (siren INT, etape TEXT, date_jugement DATE, date_parution DATE)")
    con.execute("CREATE TABLE defaillances (siren INT, date_jugement DATE)")
    # quatre restaurants créés le même jour : tombé au bout de 2 ans, fermé au bout de 3, fermé après sa faillite, toujours là
    for siren, etat, fin in [(1, "A", None), (2, "C", "2018-02-01"), (3, "C", "2021-06-01"), (4, "A", None)]:
        con.execute("INSERT INTO societes VALUES (?, '2015-01-10', ?, ?, 5499)", [siren, etat, fin])
        con.execute("INSERT INTO periodes VALUES (?, '56.10A', '2015-01-10'), (?, '68.20B', '2022-01-01')", [siren, siren])
    # une association et une société trop jeune : hors du compte
    con.execute("INSERT INTO societes VALUES (5, '2015-01-10', 'A', NULL, 9220), (6, '2020-01-10', 'A', NULL, 5499)")
    con.execute("INSERT INTO periodes VALUES (5, '56.10A', '2015-01-10'), (6, '56.10A', '2020-01-10')")
    con.execute("INSERT INTO defaillances VALUES (1, '2017-01-05'), (3, '2021-01-20')")
    con.execute("""INSERT INTO procedures VALUES
        (3, 'redressement', '2021-01-20', '2021-01-28'), (3, 'conversion', '2021-05-20', '2021-05-30'),
        (7, 'redressement', '2020-03-01', '2020-03-10'), (7, 'plan', '2021-03-01', '2021-03-10'),
        (8, 'redressement', '2026-12-01', ?)""", [FIN])
    return con


def test_chaque_societe_est_dans_une_seule_case(base):
    r = survie.mesurer(base)
    assert r["ensemble"]["n"] == 4
    resto = r["metiers"][0]
    # le métier est celui des débuts, pas celui d'après
    assert [resto["nom"], resto["n"]] == ["Restaurant", 4]
    assert resto["chutes"] == [0, 25, 25, 25, 25, 25, 50, 50, 50, 50]
    assert resto["arrets"] == [0, 0, 0, 25, 25, 25, 25, 25, 25, 25]


def test_la_suite_des_redressements(base):
    r = survie.mesurer(base)["redressements"]
    # celui de décembre 2026 n'a pas encore cinq ans de recul
    assert r == {"annees": [2020, 2021], "suivies": 2, "plan": 50.0, "liquidees": [50.0] * 5}
