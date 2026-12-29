"""Le nettoyage des annonces, sur des cas repris du vrai BODACC (sans les noms)."""

import json
from datetime import date

import pytest

from collecte.outils import DOSSIER_SQL, ouvrir


@pytest.fixture(scope="module")
def con():
    return ouvrir("1GB")


def valeur(con, expression, *params):
    return con.execute(f"SELECT {expression}", params).fetchone()[0]


def passer(con, famille, **colonnes):
    """Fabrique une annonce brute, la nettoie, et rend le résultat sous forme de dictionnaire."""
    annonce = {"id": "A1", "parution": "20260249", "dateparution": date(2026, 12, 28), "typeavis": "annonce",
               "familleavis": famille, "numerodepartement": "75", "registre": '["539358143", "539 358 143"]'} | colonnes
    con.execute("CREATE OR REPLACE TABLE brut AS SELECT " + ", ".join(f"? AS {c}" for c in annonce), list(annonce.values()))
    curseur = con.execute((DOSSIER_SQL / f"{famille}.sql").read_text())
    return dict(zip([c[0] for c in curseur.description], curseur.fetchone(), strict=True))


@pytest.mark.parametrize("registre, siren", [
    ('["539358143", "539 358 143"]', 539358143),
    ('["452 754 633", "452754633"]', 452754633),
    ("452 754 633,452754633", 452754633),
    ('["non inscrit"]', None),
    ('["539358144"]', None),   # clé fausse
    (None, None),
])
def test_siren(con, registre, siren):
    assert valeur(con, "lire_siren(?::VARCHAR)", registre) == siren


def test_cle_du_siren(con):
    assert valeur(con, "siren_valide('539358143')")
    assert valeur(con, "siren_valide('356000000')")
    assert not valeur(con, "siren_valide('539358144')")


@pytest.mark.parametrize("texte, attendu", [
    ("2026-12-10", date(2026, 12, 10)),
    ("6 septembre 2012", date(2012, 9, 6)),
    ("01 Mars 2011", date(2011, 3, 1)),
    ("1er août 2012", date(2012, 8, 1)),
    ("5 décembre 2019", date(2019, 12, 5)),
    ("01/07/2012", date(2012, 7, 1)),
    ("31 février 2012", None),
    ("sans date", None),
    (None, None),
])
def test_dates_ecrites(con, texte, attendu):
    assert valeur(con, "lire_date(?::VARCHAR)", texte) == attendu


@pytest.mark.parametrize("lue, parution, vraie", [
    (date(2012, 5, 10), "20120193", date(2012, 10, 5)),   # inversée dans l'open data
    (date(2012, 3, 1), "20120001", date(2012, 1, 3)),
    (date(2012, 12, 2), "20120030", date(2012, 2, 12)),
    (date(2015, 2, 1), "20140251", date(2015, 1, 2)),     # numéro de 2014 paru début 2015
    (date(2012, 10, 16), "20120200", date(2012, 10, 16)),  # jour > 12 : rien à inverser
    (date(2012, 6, 6), "20120107", date(2012, 6, 6)),
    (date(2026, 1, 2), "20250252", date(2026, 1, 2)),     # dernier numéro de 2025, paru le 2 janvier
    (date(2026, 1, 6), "20260002", date(2026, 1, 6)),
    (date(2026, 12, 11), "20260238", date(2026, 12, 11)),
])
def test_jour_et_mois_inverses(con, lue, parution, vraie):
    assert valeur(con, "date_a_l_endroit(?::DATE, ?)", lue, parution) == vraie


def test_liquidation(con):
    r = passer(con, "collective", listepersonnes='{"personne": {"typePersonne": "pm"}}', jugement=json.dumps({
        "type": "initial", "famille": "Jugement d'ouverture", "nature": "Jugement d'ouverture de liquidation judiciaire", "date": "2026-12-10",
        "complementJugement": "Jugement prononçant la liquidation judiciaire, date de cessation des paiements le 9 mars 2026, désignant liquidateur X"}))
    assert (r["siren"], r["personne"], r["date_jugement"], r["date_cessation"]) == (539358143, "pm", date(2026, 12, 10), date(2026, 3, 9))
    assert r["etape_texte"] == "liquidation" and not r["date_inversee"]
    assert "texte" not in r  # le texte du jugement, qui cite des personnes, n'est pas gardé


def test_liquidation_annoncee_autrement(con):
    r = passer(con, "collective", dateparution=date(2012, 5, 10), parution="20120193", listepersonnes=None, jugement=json.dumps({
        "famille": "Jugement prononçant", "nature": "Autre jugement prononçant", "date": "5 septembre 2012",
        "complementJugement": "Jugement prononçant la liquidation judiciaire sous le régime de droit commun ; date cessation des paiements : 01/07/2012 ; les créances"}))
    assert (r["date_parution"], r["date_inversee"], r["date_jugement"], r["date_cessation"]) == (date(2012, 10, 5), True, date(2012, 9, 5), date(2012, 7, 1))
    assert r["etape_texte"] == "liquidation"


def test_comptes(con):
    r = passer(con, "dpc", depot=json.dumps({"dateCloture": "2025-12-31", "typeDepot": "Comptes annuels et rapports",
                                              "descriptif": "Les comptes annuels sont accompagnés d'une déclaration de confidentialité"}))
    assert (r["date_cloture"], r["confidentiel"]) == (date(2025, 12, 31), True)


@pytest.mark.parametrize("descriptif, oui, non", [
    ("Modification survenue sur le capital, l'administration", ["capital", "direction"], ["siege", "activite", "dissolution"]),
    ("Modification survenue sur l'administration et transfert du siège social", ["direction", "siege"], ["capital"]),
    ("Dissolution de la société, cessation d'activité de la société", ["dissolution", "arret"], ["activite"]),
    ("Modification survenue sur l'activité.", ["activite"], ["arret"]),
    ("modification survenue sur le capital (augmentation)", ["capital"], ["capital_baisse"]),
])
def test_modifications(con, descriptif, oui, non):
    r = passer(con, "modification", modificationsgenerales=json.dumps({"descriptif": descriptif}))
    assert all(r[c] for c in oui) and not any(r[c] for c in non)


@pytest.mark.parametrize("capital, attendu", [
    ({"montantCapital": "1000.00", "devise": "EUR"}, 1000),
    ({"capitalVariable": "20000.00 EUR (capital variable minimum : 1000.00EUR)"}, 20000),
    ({"montantCapital": "37 000", "devise": "EUR"}, 37000),
    ({}, None),
])
def test_capital(con, capital, attendu):
    r = passer(con, "creation", acte=json.dumps({"dateCommencementActivite": "2019-04-29"}),
               listepersonnes=json.dumps({"personne": {"capital": capital, "typePersonne": "pm", "formeJuridique": "Société par actions simplifiée à associé unique"}}, ensure_ascii=False))
    assert r["capital"] == attendu and r["date_debut_activite"] == date(2019, 4, 29) and r["seul_associe"]


@pytest.mark.parametrize("texte, etape", [
    # formules relevées dans les « Autre jugement » de 2015 à 2026
    ("Ouvre les opérations de la liquidation judiciaire - Date de cessation des paiements : 12 juin 2025 - Liquidateur : X", "liquidation"),
    ("Ouvre les opérations de la liquidation judiciaire simplifiée - N° RG : 26/00012", "liquidation"),
    ("Prononce l'ouverture d'une procédure de liquidation judiciaire et a décidé de l'application de la liquidation simplifiée", "liquidation"),
    ("Jugement prononçant la liquidation judiciaire, référencée LJ 23/12, et ordonnant la cessation immédiate de l'activité", "liquidation"),
    ("Jugement constatant l’état d’insolvabilité notoire et prononçant la liquidation judiciaire simplifiée", "liquidation"),
    ("Jugement prononçant l’ouverture de la liquidation judiciaire simplifiée. Date d’insolvabilité notoire : 3 mai 2019", "liquidation"),
    ("Ouvre la procédure de redressement - Date de cessation des paiements : 5 avril 2026 - Mandataire : X", "redressement"),
    ("Ouvre la procédure de redressement après conversion de la procédure de sauvegarde", "redressement"),
    ("Jugement prononçant le redressement judiciaire, référencé RJ 25/3, et fixant à six mois la période d'observation", "redressement"),
    ("Jugement du tribunal de commerce de Melun en date du 02/02/2026 prononçant l'ouverture d'une procédure de redressement judiciaire", "redressement"),
    ("Prononce la liquidation judiciaire sur conversion de la procédure de redressement - Liquidateur : X", "conversion"),
    ("Prononce la liquidation judiciaire simplifiée sur conversion de la procédure de redressement - N° RG : 26/1", "conversion"),
    ("Ouvre la liquidation judiciaire après résolution du plan de redressement - Date de cessation des paiements : 1 mai 2026", "conversion"),
    ("Jugement prononçant la conversion en liquidation judiciaire simplifiée désignant liquidateur X", "conversion"),
    ("Par jugement, le tribunal a prononcé la conversion de la procédure de redressement judiciaire en liquidation judiciaire", "conversion"),
    ("Clôture pour insuffisance d'actif - N° RG : 25/00005", "cloture"),
    ("Clôture la procédure de redressement après arrêté d'un plan - N° RG : 24/1", "cloture"),
    ("Jugement de clôture de la procédure de liquidation judiciaire. Mandataire judiciaire : X", "cloture"),
    ("Arrête un plan de redressement - Selon les modalités suivantes : paiement des créances", "plan"),
    # ce qui n'ouvre rien
    ("Jugement prononçant la réouverture de la procédure de la liquidation judiciaire et a nommé X", "autre"),
    ("Jugement du tribunal de commerce de Paris en date du 8 octobre 2019 rectifie le jugement rendu le 3 septembre 2019 prononçant la liquidation judiciaire", "autre"),
    ("RLJ prorogation période d'observation - N° RG : 26/00550", None),
    ("Jugement de poursuite de la période d’observation dans le cadre de la procédure de redressement judiciaire", None),
    ("Dépôt de l'état des créances à la chambre commerciale du tribunal judiciaire", None),
])
def test_etape_lue_dans_le_texte(con, texte, etape):
    r = passer(con, "collective", listepersonnes='{"personne": {"typePersonne": "pm"}}', jugement=json.dumps({
        "famille": "Extrait de jugement", "nature": "Autre jugement et ordonnance", "date": "2026-06-09", "complementJugement": texte}))
    assert r["etape_texte"] == etape
