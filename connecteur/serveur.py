"""
Branche Sismo sur un assistant, par le protocole MCP : on pose ses questions en français.

    python -m connecteur.serveur

    « Le restaurant qui me doit 4 000 €, il en est où ? »            -> chercher_societe puis histoire_legale
    « Combien de chutes dans la construction en Bretagne en 2026 ? » -> compter_chutes
    « Dans quels départements ça accélère le plus ? »                -> decrire_entrepot puis interroger

Deux sources : les services publics en direct, et l'entrepôt local s'il est construit (donnees/sismo.duckdb), en lecture seule.
"""

import json
import os
from datetime import date
from pathlib import Path
from typing import Any

import duckdb
import requests
from mcp.server.mcpserver import MCPServer

from collecte.outils import DOSSIER_SQL

ANNUAIRE = "https://recherche-entreprises.api.gouv.fr/search"
BODACC = "https://bodacc-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/annonces-commerciales/records"
RACINE = Path(__file__).resolve().parent.parent
BASE = Path(os.environ.get("SISMO_BASE", RACINE / "donnees" / "sismo.duckdb"))
SITE = "https://hanislimani.github.io/Sismo/donnees"
LIGNES_MAX = 200

serveur = MCPServer(
    "sismo",
    title="Sismo, défaillances d'entreprises en France",
    instructions=(
        "Données publiques sur les faillites d'entreprises en France depuis 2008. Pour une société, cherche-la d'abord par son nom, puis lis son histoire légale. "
        "Ne dis jamais qu'une société va faire faillite : les taux décrivent des groupes de sociétés comparables, pas une société."
    ),
)


def lire_json(adresse, params=None):
    reponse = requests.get(adresse, params=params, timeout=30)
    reponse.raise_for_status()
    return reponse.json()


def fichier_du_site(nom):
    """Les chiffres publiés : dans le dossier s'ils y sont, sinon sur le site."""
    local = RACINE / "site" / "donnees" / nom
    return json.loads(local.read_text(encoding="utf-8")) if local.exists() else lire_json(f"{SITE}/{nom}")


def ouvrir_entrepot():
    """Lecture seule, sans accès au réseau ni aux autres dossiers de la machine."""
    if not BASE.exists():
        raise ValueError("L'entrepôt n'est pas construit sur cette machine. Voir « Tout refaire chez soi » dans le README.")
    con = duckdb.connect(str(BASE), read_only=True)
    con.execute(f"SET allowed_directories=['{BASE.parent}']; SET enable_external_access=false; SET lock_configuration=true")
    return con


def en_lignes(curseur, maximum=LIGNES_MAX):
    noms = [c[0] for c in curseur.description]
    return [dict(zip(noms, (str(v) if isinstance(v, date) else v for v in ligne), strict=True)) for ligne in curseur.fetchmany(maximum)]


@serveur.tool()
def chercher_societe(nom_ou_numero: str) -> list[dict]:
    """Trouve une société par son nom, son SIREN ou son SIRET. Rend au plus 5 réponses."""
    resultats = lire_json(ANNUAIRE, {"q": nom_ou_numero, "per_page": 5, "est_entrepreneur_individuel": "false", "minimal": "true", "include": "siege,finances"})["results"]
    return [{
        "siren": r["siren"], "nom": r["nom_complet"], "ville": (r.get("siege") or {}).get("libelle_commune"), "activite": r["activite_principale"],
        "creee_le": r["date_creation"], "en_activite": r["etat_administratif"] == "A", "chiffres_publics": r.get("finances"),
    } for r in resultats]


@serveur.tool()
def histoire_legale(siren: str) -> list[dict]:
    """Tous les jugements d'une société depuis 2008, et ses 100 dernières annonces : comptes déposés, changements. De la plus récente à la plus ancienne."""
    siren = "".join(c for c in siren if c.isdigit())[:9]
    con = duckdb.connect()
    con.execute((DOSSIER_SQL / "macros.sql").read_text())
    if not con.execute("SELECT siren_valide(?)", [siren]).fetchone()[0]:
        raise ValueError("Ce SIREN n'existe pas : sa clé de contrôle est fausse.")
    lues = {}
    for filtre in ("", ' and familleavis="collective"'):  # une grande société a des milliers d'annonces : ses jugements peuvent être loin
        for a in lire_json(BODACC, {
            "where": f'registre="{siren}"{filtre}', "order_by": "dateparution desc", "limit": 100,
            "select": "id,dateparution,familleavis_lib,jugement,modificationsgenerales,depot,url_complete",
        })["results"]:
            lues[a["id"]] = {"parue_le": a["dateparution"], "sorte": a["familleavis_lib"], **resumer(a, con), "lien": a["url_complete"]}
    return sorted(lues.values(), key=lambda a: a["parue_le"], reverse=True)


def reparer(texte):
    """« procÃ©dure » redevient « procédure » : une partie des annonces de 2016 à 2018 est abîmée à la source."""
    try:
        return texte.encode("cp1252").decode("utf-8") if "Ã" in texte else texte
    except UnicodeError:
        return texte


def resumer(annonce, con):
    """Le texte des jugements nomme des juges et des mandataires : on ne garde que la nature et les dates."""
    jugement, changement, depot = (json.loads(reparer(annonce.get(cle) or "{}")) or {} for cle in ("jugement", "modificationsgenerales", "depot"))
    if jugement:
        quoi = jugement.get("nature") or ""
        if quoi.lower().startswith("autre jugement"):  # une case fourre-tout : le début du texte dit ce qui s'est passé
            etape = con.execute("SELECT etape_du_texte(lower(strip_accents(?)))", [jugement.get("complementJugement") or ""]).fetchone()[0]
            quoi += f" ({etape})" if etape else ""
        return {"quoi": quoi, "jugee_le": jugement.get("date")}
    if depot:
        return {"quoi": "Comptes déposés", "exercice_clos_le": depot.get("dateCloture"), "confidentiels": "confidentialit" in (depot.get("descriptif") or "").lower()}
    return {"quoi": changement.get("descriptif")} if changement else {}


@serveur.tool()
def risque_du_groupe(activite: str, age: float, comptes: str) -> dict[str, Any]:
    """
    Combien de sociétés comparables sont tombées dans l'année qui a suivi ? C'est le taux d'un groupe, pas une note de la société.

    activite : code NAF de la société, par exemple 56.10A. age : en années.
    comptes : « publics », « caches » (déposés mais confidentiels), « absents » (rien depuis deux ans), « jeune » (moins de deux ans et demi, rien encore).
    """
    d, france = fichier_du_site("comparables.json"), fichier_du_site("france.json")
    secteur = (france["divisions"].get(activite[:2]) or ["XX"])[0]
    tranche = max(i for i, borne in enumerate(d["tranches_age"]) if age >= borne)
    case = d["groupes"].get(secteur, {}).get(comptes, {}).get(str(tranche))
    if not case:
        raise ValueError("Pas assez de sociétés comparables pour donner un taux.")
    return {"secteur": next(s["nom"] for s in france["secteurs"] if s["code"] == secteur), "societes_observees": case[0],
            "tombees_pour_1000": round(case[1] * 1000, 1), "moyenne_pour_1000": round(d["moyenne"] * 1000, 1)}


@serveur.tool()
def compter_chutes(depuis: str, jusqu_a: str, departement: str | None = None, secteur: str | None = None) -> list[dict]:
    """
    Redressements et liquidations par mois, entre deux dates (AAAA-MM-JJ).
    departement : code (75, 2A, 974). secteur : une partie du nom (construction, restaura, commerce).
    """
    con = ouvrir_entrepot()
    return en_lignes(con.execute("""
        SELECT mois, sum(defaillances)::INT AS chutes, sum(defaillances) FILTER (type = 'liquidation')::INT AS dont_liquidations_directes
        FROM fait_mois JOIN dim_secteur USING (code_secteur)
        WHERE mois BETWEEN date_trunc('month', ?::DATE) AND ?::DATE AND code_departement = coalesce(?, code_departement)
          AND strip_accents(secteur) ILIKE '%' || strip_accents(coalesce(?, '')) || '%'
        GROUP BY mois ORDER BY mois""", [depuis, jusqu_a, departement, secteur]))


@serveur.tool()
def decrire_entrepot() -> list[dict]:
    """Les tables de l'entrepôt et leurs colonnes. À lire avant d'écrire une requête."""
    return en_lignes(ouvrir_entrepot().execute("""
        SELECT table_name AS nom, string_agg(column_name || ' ' || lower(data_type), ', ' ORDER BY ordinal_position) AS colonnes
        FROM information_schema.columns WHERE table_schema = 'main' GROUP BY 1 ORDER BY 1"""))


@serveur.tool()
def interroger(requete: str) -> list[dict]:
    """Exécute une requête SQL (dialecte DuckDB) sur l'entrepôt, en lecture seule. 200 lignes au plus."""
    return en_lignes(ouvrir_entrepot().execute(requete))


if __name__ == "__main__":
    serveur.run()
