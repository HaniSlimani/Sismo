"""Le connecteur, vu par un assistant : bons outils, bonnes réponses, et rien d'autre que la lecture."""

import asyncio
import json

import duckdb
import pytest
from mcp import Client

from connecteur import serveur as c


@pytest.fixture
def entrepot(tmp_path, monkeypatch):
    base = tmp_path / "sismo.duckdb"
    con = duckdb.connect(str(base))
    con.execute("""
        CREATE TABLE dim_secteur AS SELECT * FROM (VALUES ('FZ', 'Construction'), ('I', 'Hébergement et restauration')) t(code_secteur, secteur);
        CREATE TABLE fait_mois AS SELECT * FROM (VALUES
            (DATE '2026-01-01', 'FZ', '75', 'liquidation', 10), (DATE '2026-01-01', 'FZ', '94', 'redressement', 5), (DATE '2026-02-01', 'I', '75', 'liquidation', 7)
        ) t(mois, code_secteur, code_departement, type, defaillances)""")
    con.close()
    (tmp_path.parent / "secret.csv").write_text("a\n1\n")
    monkeypatch.setattr(c, "BASE", base)
    return tmp_path


def demander(outil, **arguments):
    async def poser():
        async with Client(c.serveur) as client:
            return await client.call_tool(outil, arguments)
    return asyncio.run(poser())


def lignes(reponse):
    assert not reponse.is_error, reponse.content
    return reponse.structured_content["result"]


def test_compter(entrepot):
    assert lignes(demander("compter_chutes", depuis="2026-01-15", jusqu_a="2026-02-28", secteur="construction")) == [
        {"mois": "2026-01-01", "chutes": 15, "dont_liquidations_directes": 10}]
    assert lignes(demander("compter_chutes", depuis="2026-01-01", jusqu_a="2026-02-28", departement="75", secteur="hebergement"))[0]["chutes"] == 7


def test_interroger(entrepot):
    assert lignes(demander("interroger", requete="SELECT sum(defaillances)::INT AS n FROM fait_mois")) == [{"n": 22}]


@pytest.mark.parametrize("requete", [
    "DELETE FROM fait_mois",
    "CREATE TABLE x AS SELECT 1",
    "SELECT * FROM read_csv('/etc/passwd')",
    "SELECT * FROM read_csv('{ailleurs}/secret.csv')",
    "COPY fait_mois TO '/tmp/vol.csv'",
    "SET enable_external_access=true",
    "INSTALL httpfs",
])
def test_rien_d_autre_que_la_lecture(entrepot, requete):
    assert demander("interroger", requete=requete.format(ailleurs=entrepot.parent)).is_error


def test_histoire_sans_les_noms(monkeypatch):
    annonce = {"id": "A1", "dateparution": "2024-01-07", "familleavis_lib": "Procédures collectives", "url_complete": "https://www.bodacc.fr/x", "depot": None, "modificationsgenerales": None,
               "jugement": json.dumps({"nature": "Jugement de conversion en liquidation judiciaire", "date": "2023-12-28", "complementJugement": "désignant liquidateur Me Untel"})}
    vague = annonce | {"id": "A2", "dateparution": "2026-06-20", "jugement": json.dumps({"nature": "Autre jugement et ordonnance", "date": "2026-06-09", "complementJugement": "Ouvre la procédure de redressement - Mandataire : Me Untel"})}
    # la même annonce peut revenir dans les deux demandes : elle ne compte qu'une fois
    monkeypatch.setattr(c, "lire_json", lambda adresse, params: {"results": [annonce, vague] if "collective" in params["where"] else [annonce]})
    reponse = lignes(demander("histoire_legale", siren="389 389 545"))
    assert [r["quoi"] for r in reponse] == ["Autre jugement et ordonnance (redressement)", "Jugement de conversion en liquidation judiciaire"]
    assert "Untel" not in json.dumps(reponse)
    assert demander("histoire_legale", siren="389389546").is_error


def test_risque_du_groupe(monkeypatch):
    fichiers = {"comparables.json": {"tranches_age": [0, 1, 2, 3, 5], "moyenne": 0.012, "groupes": {"I": {"absents": {"3": [1500, 0.048]}}}},
                "france.json": {"divisions": {"56": ["I", "Restauration"]}, "secteurs": [{"code": "I", "nom": "Hébergement et restauration"}]}}
    monkeypatch.setattr(c, "fichier_du_site", fichiers.get)
    r = demander("risque_du_groupe", activite="56.10A", age=4.2, comptes="absents").structured_content
    r = r.get("result", r)
    assert (r["tombees_pour_1000"], r["moyenne_pour_1000"]) == (48.0, 12.0)


def test_annonces_abimees():
    assert c.reparer("prononÃ§ant la rÃ©solution") == "prononçant la résolution"
    assert c.reparer("déjà bon, Ã part") == "déjà bon, Ã part"
