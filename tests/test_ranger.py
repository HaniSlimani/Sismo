"""Ranger deux fois, puis reprendre l'ancien rangement : on doit retomber sur les mêmes tables."""

from datetime import date

import pytest

from collecte.outils import ouvrir
from collecte.ranger import TABLES, ranger

BRUT = {
    "bodacc/collective_2025": "('A1', 111, 'annonce', DATE '2025-03-01'), ('A2', 999, 'annonce', DATE '2025-04-01')) t(id, siren, type_avis, date_parution)",
    "bodacc/collective_2026": "('A3', 222, 'annonce', DATE '2026-03-01'), ('A3', 222, 'rectificatif', DATE '2026-03-05')) t(id, siren, type_avis, date_parution)",
    "bodacc/dpc_2025": "(111, DATE '2025-07-01', DATE '2024-12-31', false, 'Comptes annuels', 'annonce'), (111, DATE '2025-07-01', DATE '2024-12-31', false, 'Comptes annuels', 'annonce')) "
                       "t(siren, date_parution, date_cloture, confidentiel, type_depot, type_avis)",
    "bodacc/dpc_2026": "(222, DATE '2026-07-01', DATE '2025-12-31', true, 'Comptes annuels', 'annonce'), (222, DATE '2026-07-02', DATE '2025-12-31', true, 'Comptes annuels', 'annulation')) "
                       "t(siren, date_parution, date_cloture, confidentiel, type_depot, type_avis)",
    "bodacc/modification_2025": "(111, 'annonce', DATE '2025-01-05', true, 'administration')) t(siren, type_avis, date_parution, direction, texte)",
    "bodacc/modification_2026": "(222, 'annonce', DATE '2026-01-05', true, 'administration')) t(siren, type_avis, date_parution, direction, texte)",
    "bodacc/creation_2026": "(222, 'annonce', 'creation', DATE '2026-01-04', DATE '2026-01-01', 100.0, true)) t(siren, type_avis, famille, date_parution, date_debut_activite, capital, seul_associe)",
    "bodacc/radiation_2025": "(111, 'annonce', DATE '2025-12-01')) t(siren, type_avis, date_parution)",
    "bodacc/vente_2025": "(111, 'annonce', DATE '2025-11-01')) t(siren, type_avis, date_parution)",
    "bilans": "(111, DATE '2024-12-31')) t(siren, date_cloture)",
    "liasses": "(111, DATE '2024-12-31')) t(siren, date_cloture)",
    "sirene/societes": "(111, 'A'), (222, 'A')) t(siren, etat)",
    "sirene/periodes": "(111, DATE '2020-01-01')) t(siren, date_debut)",
    "sirene/etablissements": "(111, 1, DATE '2020-01-01')) t(siren, nic, date_debut)",
}


@pytest.fixture
def donnees(tmp_path):
    con = ouvrir()
    for nom, valeurs in BRUT.items():
        chemin = tmp_path / f"{nom}.parquet"
        chemin.parent.mkdir(parents=True, exist_ok=True)
        con.execute(f"COPY (SELECT * FROM (VALUES {valeurs}) TO '{chemin}' (FORMAT parquet)")
    return tmp_path


def lire(donnees, table):
    curseur = ouvrir().execute(f"SELECT * FROM '{donnees}/final/{table}.parquet' ORDER BY ALL")
    return [c[0] for c in curseur.description], curseur.fetchall()


def test_ranger(donnees):
    lignes = ranger(donnees, "1GB")
    # une personne (999) reste comptée, mais sans son numéro ; doublons et annonces annulées sortent
    assert lire(donnees, "procedures")[1] == [("A1", 111, "annonce", date(2025, 3, 1)), ("A2", None, "annonce", date(2025, 4, 1)), ("A3", 222, "annonce", date(2026, 3, 1))]
    assert (lignes["comptes"], lignes["changements"]) == (2, 2)


def test_reprendre(donnees):
    ranger(donnees, "1GB")
    avant = {t: lire(donnees, t) for t in TABLES}
    (donnees / "final").rename(donnees / "ancien")
    for ancien in (donnees / "bodacc").glob("*_2025.parquet"):
        ancien.unlink()
    ranger(donnees, "1GB", depuis=date(2026, 1, 1))
    for table in TABLES:
        noms, lignes = lire(donnees, table)
        ordre = [noms.index(n) for n in avant[table][0]]
        assert sorted(tuple(ligne[i] for i in ordre) for ligne in lignes) == sorted(avant[table][1]), table
