"""
La France en 1 000 entreprises : ce que montre la page d'accueil du site.

    python -m modele.ville

Le modèle de la dernière année finie est rejoué : il n'a appris que sur les années d'avant, et il classe toutes les sociétés
vivantes la veille du 1er janvier. On les range de la plus fragile à la plus solide, on coupe la file en 1 000 parts égales,
et on tire une société au sort dans chaque part. Les chutes gardent leurs vraies proportions : s'il en tombe 16 sur 1 000
en France, il en tombe 16 ici, à la même place dans la file.

Rien ne permet de reconnaître une société : ni nom, ni SIREN, ni commune. Sa région n'est dite que si au moins 100 sociétés
du même métier s'y trouvent.

Sorties : resultats/ville.json, resultats/duels.json, resultats/questions.json
"""

import csv
import json
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd
from sklearn.metrics import roc_auc_score

from collecte.outils import dire
from modele.apprendre import apprendre, charger, indices, prevoir
from modele.evaluer import DERNIERE, FAMILLES, OUBLI, PART_SAINES, PREMIERE_PHOTO, RESULTATS, TOURS, attraper, grille_classique, photos_avant
from modele.photographier import BASE, PHOTOS

METIERS = Path("publier/metiers.csv")
SEEDS = Path("entrepot/seeds")
VILLE, DUELS = 1000, 60
FORMES = {5498: "EURL", 5499: "SARL", 5710: "SAS", 5720: "SASU", 5599: "SA", 5505: "SA", 5510: "SA", 5515: "SA"}

# Ce qui pèse dans la note, regroupé en quelques raisons qu'on peut dire en français.
RAISONS = {
    "metier": ["division", "climat_division", "climat_metier", "tendance_metier"],
    "lieu": ["departement", "climat_departement", "climat_commune"],
    "age": ["age"],
    "depart": ["categorie_juridique", "seul_associe", "capital_depart"],
    "comptes": FAMILLES["Dépôts de comptes"],
    "bilan": FAMILLES["Bilans"],
    "direction": ["direction_24m", "direction_12m", "mois_depuis_direction", "direction_vie"],
    "adresse": ["siege_24m", "mois_depuis_siege", "siege_vie", "voisines", "chutes_voisines", "chutes_voisines_3ans"],
    "etablissements": FAMILLES["Établissements"],
}


def references():
    metiers = {m["code"]: (m["nom"], m["famille"]) for m in csv.DictReader(METIERS.open(encoding="utf-8"))}
    divisions = {d["code_division"]: d["division"] for d in csv.DictReader((SEEDS / "ref_divisions.csv").open(encoding="utf-8"))}
    regions = {d["code_departement"]: d["region"] for d in csv.DictReader((SEEDS / "ref_departements.csv").open(encoding="utf-8"))}
    return metiers, divisions, regions


def metier(naf, metiers, divisions):
    if naf in metiers:
        return metiers[naf]
    return divisions.get(str(naf)[:2], "Activité inconnue"), "bureau"


def raisons(modele, table):
    """Combien chaque raison ajoute ou enlève à la note d'une société (valeurs de Shapley, en log-cotes)."""
    parts = modele.predict(indices(table[modele.feature_name()], modele.categories_apprises), pred_contrib=True)[:, :-1]
    noms = modele.feature_name()
    ou = {f: r for r, liste in RAISONS.items() for f in liste}
    groupes = {}
    for j, f in enumerate(noms):
        r = ou.get(f, "changements")
        groupes[r] = groupes.get(r, 0) + parts[:, j]
    return pd.DataFrame(groupes, index=table.index)


def decrire(ligne, poids, metiers, divisions, regions, assez):
    """Une société, avec ce que tout le monde pouvait savoir d'elle ce jour-là."""
    vide = pd.isna
    nom, famille = metier(ligne.naf, metiers, divisions)
    region = regions.get(ligne.departement)
    if vide(ligne.mois_depuis_cloture):
        comptes = "jeune" if ligne.age < 2.5 else "jamais"
    elif ligne.mois_depuis_cloture >= 24:
        comptes = "arretes"
    else:
        comptes = "caches" if ligne.comptes_caches == 1 else "publics"
    fiche = {
        "m": nom, "f": famille, "a": int(ligne.age), "j": FORMES.get(int(ligne.categorie_juridique or 0), "Société"),
        "r": region if (ligne.naf, region) in assez else None, "c": comptes,
        "cm": None if vide(ligne.mois_depuis_cloture) else int(ligne.mois_depuis_cloture),
        "re": int(ligne.retard_inhabituel) if not vide(ligne.retard_inhabituel) and ligne.retard_inhabituel >= 90 else None,
        "fp": None if vide(ligne.autonomie) else int(ligne.autonomie < 0),
        "pe": None if vide(ligne.l_exercices_en_perte) else int(ligne.l_exercices_en_perte),
        "d": 0 if vide(ligne.direction_24m) else int(ligne.direction_24m), "s": 0 if vide(ligne.siege_24m) else int(ligne.siege_24m),
        "fe": 0 if vide(ligne.fermetures_24m) else int(ligne.fermetures_24m), "ou": 0 if vide(ligne.ouvertures_24m) else int(ligne.ouvertures_24m),
        "v": int(not vide(ligne.voisines) and ligne.voisines < 20 and (ligne.chutes_voisines_3ans or 0) >= 1),
        "k": None if vide(ligne.capital_depart) else int(float(f"{ligne.capital_depart:.2g}")),
        "x": None if vide(ligne.climat_metier) else round(float(ligne.climat_metier) * 1000),
        "w": {r: round(float(p), 2) for r, p in poids.items() if abs(p) >= 0.05},
    }
    return {c: v for c, v in fiche.items() if v not in (None, 0) or c in ("a", "fp", "pe")}


def tirer_la_ville(juge, hasard):
    """Une société par millième. Rend les lignes choisies, de la plus fragile à la plus solide."""
    juge = juge.sort_values("score", ascending=False, kind="stable").reset_index(drop=True)
    n = len(juge)
    juge["part"] = np.minimum(np.arange(n) * VILLE // n, VILLE - 1)
    tombees = juge.index[juge.tombe_12m].to_numpy()
    combien = round(len(tombees) / n * VILLE)
    trouvees = round(attraper(juge.tombe_12m, juge.grille, 0.1) * combien)     # ce que la grille des banques en attrape
    redresses = round(float((juge.type[tombees] == "redressement").mean()) * combien)
    haut_grille = set(juge.grille.nlargest(n // 10).index)
    for _ in range(50_000):
        choix, parts = [], set()
        for k in range(combien):
            # la k-ième chute de la ville est prise autour de la même place dans la file de toutes les chutes
            a, b = len(tombees) * (k + 0.3) / combien, len(tombees) * (k + 0.7) / combien
            i = int(tombees[int(hasard.uniform(a, b))])
            if juge.part[i] in parts:
                break
            parts.add(juge.part[i])
            choix.append(i)
        if len(choix) == combien and sum(i in haut_grille for i in choix) == trouvees and sum(juge.type[choix] == "redressement") == redresses:
            break
    else:
        raise SystemExit("pas trouvé de tirage qui respecte les proportions")
    saines = juge[~juge.tombe_12m & ~juge.part.isin(parts)]
    tirage = saines.groupby("part").sample(1, random_state=int(hasard.integers(1e9))).index.tolist()
    ville = juge.loc[sorted(choix + tirage, key=lambda i: juge.part[i])]
    assert len(ville) == VILLE
    return ville


def tirer_les_duels(juge, hasard, gagnes):
    """Une société qui va tomber contre une qui tient, tirées au sort. Le modèle en gagne la même part que sur toute la France."""
    tombees, debout = juge.index[juge.tombe_12m].to_numpy(), juge.index[~juge.tombe_12m].to_numpy()
    voulu, duels, pris = {True: round(DUELS * gagnes), False: DUELS - round(DUELS * gagnes)}, [], set()
    while len(duels) < DUELS:
        a, b = int(hasard.choice(tombees)), int(hasard.choice(debout))
        if a in pris or b in pris or juge.naf[a] == "00.00Z" or juge.naf[b] == "00.00Z":
            continue
        gagne = bool(juge.score[a] > juge.score[b])
        if voulu[gagne]:
            voulu[gagne] -= 1
            pris |= {a, b}
            duels.append((a, b, gagne))
    return duels


def questions(annee, dossier=PHOTOS):
    """Quelques questions simples, posées à toute la France sur quatre ans."""
    photos = ", ".join(f"'{Path(dossier) / f'photo_{a}-12-31.parquet'}'" for a in range(annee - 4, annee))
    con = duckdb.connect()
    con.execute(f"CREATE VIEW p AS SELECT * FROM read_parquet([{photos}], union_by_name=true)")
    lire = lambda s: [[None if v is None else round(v, 5) if isinstance(v, float) else v for v in ligne] for ligne in con.execute(s).fetchall()]  # noqa: E731
    signes = {
        "comptes arrêtés": "coalesce(mois_depuis_cloture, 99) >= 24 AND age >= 3", "fonds propres négatifs": "autonomie < 0", "retard": "retard_inhabituel >= 90",
        "fermeture": "fermetures_24m >= 1", "déménagement": "siege_24m >= 1", "voisine tombée": "voisines < 20 AND chutes_voisines_3ans >= 1",
        "pertes": "l_exercices_en_perte >= 2", "métier fragile": "climat_metier >= 0.03",
    }
    somme = " + ".join(f"coalesce(({c})::INT, 0)" for c in signes.values())
    return {
        "moyenne": lire("SELECT avg(tombe_12m::INT), count(*) FROM p")[0],
        "age": lire("SELECT least(floor(age), 40)::INT, count(*), avg(tombe_12m::INT) FROM p GROUP BY 1 ORDER BY 1"),
        "nombre_de_signes": lire(f"SELECT least({somme}, 5), count(*), avg(tombe_12m::INT) FROM p GROUP BY 1 ORDER BY 1"),
        "un_signe": {nom: lire(f"SELECT count(*), avg(tombe_12m::INT) FROM p WHERE {c}")[0] for nom, c in signes.items()},
        "metiers": lire("SELECT naf, count(*), avg(tombe_12m::INT) FROM p GROUP BY 1 HAVING count(*) >= 8000 ORDER BY 3 DESC"),
        "comptes": lire("""SELECT CASE WHEN mois_depuis_cloture IS NULL AND age < 2.5 THEN 'jeune' WHEN mois_depuis_cloture IS NULL THEN 'jamais' WHEN mois_depuis_cloture >= 24 THEN 'arretes'
                                   WHEN comptes_caches = 1 THEN 'caches' ELSE 'publics' END, count(*), avg(tombe_12m::INT) FROM p GROUP BY 1 ORDER BY 3 DESC"""),
        "capital": lire("""SELECT CASE WHEN capital_depart < 100 THEN 'moins de 100 €' WHEN capital_depart < 1000 THEN 'de 100 à 999 €' WHEN capital_depart = 1000 THEN '1 000 €'
                                   WHEN capital_depart < 5000 THEN 'de 1 000 à 4 999 €' WHEN capital_depart < 10000 THEN 'de 5 000 à 9 999 €' WHEN capital_depart < 50000 THEN 'de 10 000 à 49 999 €' ELSE '50 000 € et plus' END,
                                   count(*), avg(tombe_12m::INT) FROM p WHERE capital_depart IS NOT NULL AND age BETWEEN 1 AND 6 GROUP BY 1 ORDER BY 3 DESC"""),
    }


def avance(annee, dossier=PHOTOS, tours=TOURS):
    """
    Combien de temps à l'avance ? Le même modèle, arrêté cinq ans avant, regarde les photos des quatre dernières années.
    Où étaient alors classées les sociétés tombées pendant la dernière année ?
    """
    modele = apprendre(charger([f"{a}-12-31" for a in range(PREMIERE_PHOTO, annee - 4)], part_saines=PART_SAINES, dossier=dossier, oubli=OUBLI), tours=tours)
    lignes = []
    for h in range(1, 5):
        t = charger([f"{annee - h}-12-31"], dossier=dossier)
        jour = pd.to_datetime(t.date_jugement)
        vise = ((jour >= f"{annee}-01-01") & (jour <= f"{annee}-12-31")).to_numpy()
        place = 1 - pd.Series(prevoir(modele, t)).rank(pct=True).to_numpy()
        lignes.append({"annees_avant": h, "existaient": int(vise.sum()), "dans_les_10": round(float((place[vise] < 0.1).mean()), 4), "dans_les_20": round(float((place[vise] < 0.2).mean()), 4),
                       "place_mediane": round(float(np.median(place[vise])), 4)})
        dire(f"{h} an(s) avant : {lignes[-1]}")
    return lignes


def ecrire_duels(annee, juge, modele, hasard, noms, sortie):
    gagnes = float(roc_auc_score(juge.tombe_12m.astype(int), juge.score))
    duels = tirer_les_duels(juge, hasard, gagnes)
    lignes = juge.loc[[i for a, b, _ in duels for i in (a, b)]]
    poids, place = raisons(modele, lignes), juge.score.rank(ascending=False, pct=True)

    def dire_un(i):
        return decrire(lignes.loc[i], poids.loc[i], *noms) | {"p": round(float(place[i]) * 100, 1)} | ({"q": lignes.type[i][0]} if lignes.tombe_12m[i] else {})

    contenu = {"annee": annee, "gagnes": round(gagnes, 4), "duels": [{"tombe": dire_un(a), "tient": dire_un(b), "sismo": int(g)} for a, b, g in duels]}
    (sortie / "duels.json").write_text(json.dumps(contenu, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    dire(f"duels : le modèle en gagne {sum(g for *_, g in duels)} sur {len(duels)}")


def types_de_chute(base=BASE):
    """Redressement (l'entreprise continue, sous contrôle) ou liquidation (elle ferme)."""
    with duckdb.connect(str(base), read_only=True) as con:
        return con.execute("SELECT siren, type FROM defaillances").df().set_index("siren").type


def tout(annee=DERNIERE, dossier=PHOTOS, sortie=RESULTATS, tours=TOURS, premiere=PREMIERE_PHOTO, part=PART_SAINES, base=BASE):
    sortie.mkdir(exist_ok=True)
    metiers, divisions, regions = references()
    hasard = np.random.default_rng(annee)
    appris = charger(photos_avant(annee, premiere), part_saines=part, dossier=dossier, oubli=OUBLI)
    modele = apprendre(appris, tours=tours)
    juge = charger([f"{annee - 1}-12-31"], dossier=dossier)
    juge["score"] = prevoir(modele, juge)
    juge["grille"] = grille_classique(appris, juge.drop(columns=["score"]))
    juge["type"] = juge.siren.map(types_de_chute(base)).where(juge.tombe_12m, "")
    del appris
    comptees = juge.assign(region=juge.departement.map(regions)).groupby(["naf", "region"]).size()
    assez = set(comptees[comptees >= 100].index)

    ville = tirer_la_ville(juge, hasard)
    poids = raisons(modele, ville)
    rang_grille = ville.grille.rank(ascending=False, method="first").astype(int)
    mois = pd.to_datetime(ville.date_jugement).dt.month
    maisons = [decrire(ligne, poids.loc[i], metiers, divisions, regions, assez) | {"b": int(rang_grille[i])} | ({"t": int(mois[i]), "q": ligne.type[0]} if ligne.tombe_12m else {}) for i, ligne in ville.iterrows()]
    trouve = sum("t" in m for m in maisons[:100])
    (sortie / "ville.json").write_text(json.dumps({"annee": annee, "societes": len(juge), "chutes": int(juge.tombe_12m.sum()), "maisons": maisons}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    dire(f"ville : {sum('t' in m for m in maisons)} chutes, {trouve} dans les 100 premières, {sum('t' in m and m['b'] <= 100 for m in maisons)} pour la grille des banques")

    ecrire_duels(annee, juge, modele, hasard, (metiers, divisions, regions, assez), sortie)
    del juge

    reponses = questions(annee, dossier) | {"avance": avance(annee, dossier, tours=tours)}
    (sortie / "questions.json").write_text(json.dumps(reponses, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return maisons


if __name__ == "__main__":
    tout()
