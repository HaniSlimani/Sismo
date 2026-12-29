"""La mise à jour quotidienne : pas de doublon, pas de trou."""

from datetime import date

from collecte.outils import ouvrir
from collecte.quotidien import ajouter, periodes


def test_periodes_a_cheval_sur_deux_annees():
    assert list(periodes(date(2026, 12, 23), date(2027, 1, 4))) == [(date(2026, 12, 23), date(2027, 1, 1)), (date(2027, 1, 1), date(2027, 2, 1))]


def test_ajouter(tmp_path):
    con = ouvrir()
    con.execute(f"COPY (SELECT 111::INT AS siren) TO '{tmp_path}/societes.parquet'")
    con.execute(f"COPY (SELECT * FROM (VALUES ('A1', 111, DATE '2026-12-20', 'ancien'), ('A2', 111, DATE '2026-12-22', 'ancien')) t(id, siren, date_parution, nature)) TO '{tmp_path}/procedures.parquet'")
    # A2 revient corrigée, A3 est nouvelle et concerne une personne : son numéro n'est pas gardé
    con.execute(f"COPY (SELECT * FROM (VALUES ('A2', 111, DATE '2026-12-22', 'corrigé'), ('A3', 999, DATE '2027-01-04', 'neuf')) t(id, siren, date_parution, nature)) TO '{tmp_path}/n.parquet'")
    assert ajouter(con, tmp_path, tmp_path / "n.parquet") == 3
    assert con.execute(f"SELECT id, siren, nature FROM '{tmp_path}/procedures.parquet' ORDER BY id").fetchall() == [("A1", 111, "ancien"), ("A2", 111, "corrigé"), ("A3", None, "neuf")]
