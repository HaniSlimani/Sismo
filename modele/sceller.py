"""
Scelle la prévision d'une année : chacun peut vérifier qu'elle n'a pas bougé, personne ne peut lire la liste.

    SISMO_CLE="une longue phrase secrète" python -m modele.sceller 2027

1. Le modèle apprend sur toutes les photos dont on connaît la réponse, puis classe les sociétés vivantes.
2. Le classement est écrit toujours de la même façon, un SIREN et un rang par ligne. Son empreinte SHA-256 est publiée.
3. Le fichier est chiffré. La clé n'est pas dans le dépôt : le relevé quotidien la lit dans les secrets de GitHub.

On ne publie pas la liste : dire publiquement qu'une société est fragile peut suffire à la faire tomber.
"""

import base64
import gzip
import hashlib
import json
import os
import sys
from datetime import UTC, date, datetime
from pathlib import Path

import numpy as np
import pandas as pd
from cryptography.fernet import Fernet, InvalidToken

from collecte.outils import dire

DOSSIER = Path("scelle")


def serrure(phrase, annee):
    """Transforme la phrase secrète en clé. Le calcul est lent exprès : essayer des phrases au hasard coûte cher."""
    cle = hashlib.scrypt(phrase.encode(), salt=f"sismo-{annee}".encode(), n=2**15, r=8, p=1, maxmem=2**26, dklen=32)
    return Fernet(base64.urlsafe_b64encode(cle))


def ecrire_classement(siren, score):
    """Le rang 1 est la société la plus fragile. Les lignes sont triées par SIREN : l'ordre du fichier ne dit rien."""
    siren, score = np.asarray(siren), np.asarray(score)
    rangs = np.empty(len(siren), dtype=np.int64)
    rangs[np.lexsort((siren, -score))] = np.arange(1, len(siren) + 1)
    ordre = np.argsort(siren)
    return pd.DataFrame({"siren": siren[ordre], "rang": rangs[ordre]}).to_csv(index=False, sep=";", lineterminator="\n").encode()


def lire_classement(texte):
    return pd.read_csv(pd.io.common.BytesIO(texte), sep=";").set_index("siren").rang


def sceller(siren, score, annee, phrase, dossier=DOSSIER):
    texte = ecrire_classement(siren, score)
    ordonnes = np.sort(np.asarray(score))[::-1]
    fiche = {
        "annee": annee,
        "scelle_le": datetime.now(UTC).isoformat(timespec="seconds"),
        "empreinte": hashlib.sha256(texte).hexdigest(),
        "societes": int(len(ordonnes)),
        "attendu": round(float(ordonnes.sum())),
        "attendu_dix": round(float(ordonnes[: round(len(ordonnes) * 0.1)].sum() / ordonnes.sum()), 4),
    }
    dossier.mkdir(exist_ok=True)
    (dossier / f"classement_{annee}.chiffre").write_bytes(serrure(phrase, annee).encrypt(gzip.compress(texte, mtime=0)))
    (dossier / f"empreinte_{annee}.json").write_text(json.dumps(fiche, indent=2) + "\n", encoding="utf-8")
    dire(f"prévision {annee} scellée : {fiche['empreinte']}")
    return fiche


def ouvrir(annee, phrase, dossier=DOSSIER):
    """Déchiffre le classement et vérifie que c'est bien celui dont l'empreinte a été publiée."""
    fiche = json.loads((dossier / f"empreinte_{annee}.json").read_text(encoding="utf-8"))
    try:
        texte = gzip.decompress(serrure(phrase, annee).decrypt((dossier / f"classement_{annee}.chiffre").read_bytes()))
    except InvalidToken:
        raise SystemExit("La clé SISMO_CLE n'ouvre pas ce classement.") from None
    if hashlib.sha256(texte).hexdigest() != fiche["empreinte"]:
        raise SystemExit("Le classement ne correspond pas à l'empreinte publiée.")
    return lire_classement(texte), fiche


if __name__ == "__main__":
    from modele.apprendre import apprendre, charger, prevoir
    from modele.evaluer import OUBLI, PART_SAINES, TOURS, photos_avant
    from modele.photographier import PHOTOS, enregistrer, ouvrir_base

    annee = int(sys.argv[1])
    phrase = os.environ.get("SISMO_CLE", "")
    if len(phrase) < 16:
        raise SystemExit("Il manque le secret SISMO_CLE (16 caractères au moins).")
    photo = f"{annee - 1}-12-31"
    for jour in [*photos_avant(annee), photo]:
        if not (PHOTOS / f"photo_{jour}.parquet").exists():
            with ouvrir_base() as con:
                enregistrer(con, date.fromisoformat(jour))

    modele = apprendre(charger(photos_avant(annee), part_saines=PART_SAINES, oubli=OUBLI), tours=TOURS)
    vivantes = charger([photo])
    sceller(vivantes.siren, prevoir(modele, vivantes), annee, phrase)
