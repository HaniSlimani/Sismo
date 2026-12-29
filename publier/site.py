"""
Prépare les fichiers lus par le site, à partir de l'entrepôt.

    python -m publier.site                tout
    python -m publier.site quotidien      seulement ce qui change chaque jour

    battements.json    nombre d'entreprises jugées chaque jour depuis 2008
    france.json        un an de défaillances par département et par secteur, et la série mensuelle
    signes.json        taux de chute observé quand un signe est présent
    comparables.json   taux de chute observé par secteur, âge et état des comptes
    modele.json        ce que vaut le modèle, écrit par modele.evaluer
    scelle.json        la prévision scellée et ses relevés, avec la répétition sur l'année passée
"""

import json
import sys
from pathlib import Path

from collecte.outils import dire
from modele.evaluer import DERNIERE
from modele.photographier import PHOTOS, ouvrir_base

SORTIE = Path("site/donnees")
RESULTATS = Path("resultats")
QUATRE_PHOTOS = tuple(f"{a}-12-31" for a in range(DERNIERE - 4, DERNIERE))
TRANCHES_AGE = [0, 1, 2, 3, 5, 7, 10, 15, 25, 1000]


def ecrire(nom, contenu, dossier=SORTIE):
    chemin = Path(dossier) / nom
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text(json.dumps(contenu, ensure_ascii=False, separators=(",", ":"), default=str), encoding="utf-8")
    dire(f"{nom} : {chemin.stat().st_size / 1000:.0f} ko")


def battements(con):
    """Une valeur par jour, du 1er janvier 2008 à la dernière parution lue."""
    lignes = con.execute("""
        SELECT d.jour, count(o.id)
        FROM dim_date d LEFT JOIN ouvertures o ON o.date_jugement = d.jour
        WHERE d.jour <= (SELECT max(date_parution) FROM ouvertures)
        GROUP BY d.jour ORDER BY d.jour""").fetchall()
    return {"debut": lignes[0][0], "fin": lignes[-1][0], "jours": [n for _, n in lignes]}


def dernier_mois_complet(con):
    """Un jugement paraît une dizaine de jours après. Un mois est complet quand on a lu 20 jours de journaux après sa fin."""
    return con.execute("SELECT last_day((max(date_parution) - INTERVAL 20 DAY - INTERVAL 1 MONTH)::DATE) FROM ouvertures").fetchone()[0]


def france(con):
    fin = dernier_mois_complet(con)
    un_an = f"date_jugement > last_day((DATE '{fin}' - INTERVAL 12 MONTH)::DATE) AND date_jugement <= DATE '{fin}'"
    avant = f"date_jugement > last_day((DATE '{fin}' - INTERVAL 24 MONTH)::DATE) AND date_jugement <= last_day((DATE '{fin}' - INTERVAL 12 MONTH)::DATE)"
    secteurs = con.execute("SELECT code_secteur, secteur, secteur_court FROM dim_secteur ORDER BY code_secteur").fetchall()
    rang = {code: i for i, (code, _, _) in enumerate(secteurs)}
    vide = lambda: [0] * len(secteurs)  # noqa: E731

    departements = {code: {"nom": nom, "region": region, "chutes": vide(), "avant": vide(), "societes": vide()}
                    for code, nom, region in con.execute("SELECT * FROM dim_departement ORDER BY 1").fetchall()}
    for code, secteur, n, a in con.execute(f"""
            SELECT code_departement, code_secteur, count(*) FILTER ({un_an}), count(*) FILTER ({avant})
            FROM ouvertures WHERE nature = 'société' GROUP BY 1, 2""").fetchall():
        departements[code]["chutes"][rang[secteur]] = n
        departements[code]["avant"][rang[secteur]] = a
    # le nombre de sociétés au milieu de la période : la moyenne entre les deux fins d'année
    for code, secteur, n in con.execute(f"""
            SELECT code_departement, code_secteur, sum(societes) FROM fait_stock WHERE annee = year(DATE '{fin}') - 1 GROUP BY 1, 2""").fetchall():
        departements[code]["societes"][rang[secteur]] = int(n)

    mois = con.execute(f"""
        SELECT d.mois, coalesce(sum(f.defaillances), 0)
        FROM (SELECT DISTINCT debut_mois AS mois FROM dim_date WHERE debut_mois <= DATE '{fin}') d
        LEFT JOIN fait_mois f USING (mois) GROUP BY 1 ORDER BY 1""").fetchall()
    total, total_avant = con.execute(f"SELECT count(*) FILTER ({un_an}), count(*) FILTER ({avant}) FROM ouvertures").fetchone()
    return {
        "fin": fin, "total": total, "avant": total_avant,
        "secteurs": [{"code": c, "nom": n, "court": k} for c, n, k in secteurs],
        "divisions": {code: [secteur, nom] for code, secteur, nom in con.execute("SELECT code_division, code_secteur, division FROM ref_divisions ORDER BY 1").fetchall()},
        "departements": departements,
        "mois": {"debut": mois[0][0], "valeurs": [int(n) for _, n in mois]},
    }


# Les signes : une condition simple, vérifiable à la main dans les sources publiques.
# Pour les voisines, on écarte les adresses de plus de 20 sociétés : ce sont des centres de domiciliation.
SIGNES = {
    "fonds_propres_negatifs": ("Ses fonds propres sont négatifs", "autonomie < 0", "autonomie IS NOT NULL"),
    "sans_comptes": ("Aucun exercice publié depuis deux ans", "mois_depuis_cloture >= 24", "age >= 3"),
    "en_retard": ("A déposé ses comptes trois mois plus tard que d'habitude", "retard_inhabituel >= 90", "retard_inhabituel IS NOT NULL"),
    "se_cache": ("Cache ses comptes, alors qu'elle les montrait l'année d'avant", "se_cache = 1", "se_cache IS NOT NULL"),
    "direction": ("A changé de direction dans l'année", "direction_12m >= 1", "true"),
    "direction_2": ("A changé deux fois de direction en deux ans", "direction_24m >= 2", "true"),
    "siege": ("A déménagé son siège depuis deux ans", "siege_24m >= 1", "true"),
    "fermeture": ("A fermé un établissement depuis deux ans", "fermetures_24m >= 1", "true"),
    "capital": ("A réduit son capital depuis deux ans", "capital_baisse = 1", "true"),
    "pertes": ("Au moins deux exercices en perte sur trois", "l_exercices_en_perte >= 2", "l_exercices_en_perte IS NOT NULL"),
    "tresorerie": ("Moins de 2 % de trésorerie dans son bilan", "l_tresorerie < 0.02", "l_tresorerie IS NOT NULL"),
    "voisines": ("Une société voisine, à la même adresse, est tombée depuis trois ans", "chutes_voisines_3ans >= 1", "voisines < 20"),
}


def signes(con, jours, dossier=PHOTOS):
    photos = ", ".join(f"'{Path(dossier) / f'photo_{j}.parquet'}'" for j in jours)
    con.execute(f"CREATE OR REPLACE TEMP VIEW photos AS SELECT * FROM read_parquet([{photos}], union_by_name=true)")
    moyenne, societes = con.execute("SELECT avg(tombe_12m::INT), count(*) FROM photos").fetchone()
    liste = []
    for cle, (texte, condition, connu) in SIGNES.items():
        n, tombees, sans, tombees_sans = con.execute(f"""
            SELECT count(*) FILTER ({condition}), count(*) FILTER ({condition} AND tombe_12m),
                   count(*) FILTER (NOT coalesce({condition}, false)), count(*) FILTER (NOT coalesce({condition}, false) AND tombe_12m)
            FROM photos WHERE {connu}""").fetchone()
        if n:
            liste.append({"cle": cle, "texte": texte, "societes": n, "taux": round(tombees / n, 5), "sans": round(tombees_sans / max(sans, 1), 5)})
    liste.sort(key=lambda s: -s["taux"])
    return {"photos": jours, "societes": societes, "moyenne": round(moyenne, 5), "signes": liste}


ETAT_COMPTES = """CASE WHEN mois_depuis_cloture IS NULL AND age < 2.5 THEN 'jeune'
                       WHEN mois_depuis_cloture IS NULL OR mois_depuis_cloture >= 24 THEN 'absents'
                       WHEN comptes_caches = 1 THEN 'caches' ELSE 'publics' END"""


def comparables(con):
    """Taux observé pour chaque groupe. Un petit groupe est tiré vers la moyenne de son secteur : 300 sociétés de poids."""
    bornes = " ".join(f"WHEN age < {haut} THEN {i}" for i, haut in enumerate(TRANCHES_AGE[1:]))
    lignes = con.execute(f"""
        WITH rangees AS (
            SELECT coalesce(d.code_secteur, 'XX') AS secteur, CASE {bornes} END AS tranche, {ETAT_COMPTES} AS comptes, tombe_12m::INT AS tombee
            FROM photos p LEFT JOIN ref_divisions d ON d.code_division = p.division
        ),
        par_secteur AS (SELECT secteur, avg(tombee) AS taux FROM rangees GROUP BY 1)
        SELECT secteur, tranche, comptes, count(*), (sum(tombee) + 300 * any_value(s.taux)) / (count(*) + 300)
        FROM rangees JOIN par_secteur s USING (secteur) GROUP BY 1, 2, 3 ORDER BY 1, 2, 3""").fetchall()
    groupes = {}
    for secteur, tranche, comptes, n, taux in lignes:
        groupes.setdefault(secteur, {}).setdefault(comptes, {})[tranche] = [n, round(taux, 5)]
    moyenne = con.execute("SELECT avg(tombe_12m::INT) FROM photos").fetchone()[0]
    return {"moyenne": round(moyenne, 5), "tranches_age": TRANCHES_AGE[:-1], "groupes": groupes}


def modele(resultats=RESULTATS, sortie=SORTIE):
    """Les notes du modèle, et la répétition générale à côté des relevés s'il y en a déjà."""
    ecrire("modele.json", json.loads((resultats / "modele.json").read_text(encoding="utf-8")), sortie)
    scelle = Path(sortie) / "scelle.json"
    ancien = json.loads(scelle.read_text(encoding="utf-8")) if scelle.exists() else {}
    ecrire("scelle.json", ancien | {"repetition": json.loads((resultats / "repetition.json").read_text(encoding="utf-8"))}, sortie)


def quotidien(con, sortie=SORTIE):
    ecrire("battements.json", battements(con), sortie)
    ecrire("france.json", france(con), sortie)


def tout(con, jours=QUATRE_PHOTOS, dossier=PHOTOS, sortie=SORTIE):
    quotidien(con, sortie)
    ecrire("signes.json", signes(con, list(jours), dossier), sortie)
    ecrire("comparables.json", comparables(con), sortie)
    if (RESULTATS / "modele.json").exists():
        modele(sortie=sortie)


if __name__ == "__main__":
    (quotidien if "quotidien" in sys.argv else tout)(ouvrir_base())
