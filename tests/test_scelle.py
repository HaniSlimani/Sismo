"""Le scellé doit être impossible à retoucher, et le relevé ne doit compter que ce qui était prévu."""

import json
from datetime import date

import numpy as np
import pandas as pd
import pytest

from modele.relever import compter
from modele.sceller import ecrire_classement, lire_classement, ouvrir, sceller

SIREN = np.array([300, 100, 200, 400])
SCORE = np.array([0.02, 0.50, 0.02, 0.01])
PHRASE = "le tribunal ouvre à neuf heures"


def test_rangs():
    rangs = lire_classement(ecrire_classement(SIREN, SCORE))
    # à score égal, le plus petit SIREN passe devant : le classement est toujours le même
    assert rangs.to_dict() == {100: 1, 200: 2, 300: 3, 400: 4}


def test_ouvrir_ce_qu_on_a_scelle(tmp_path):
    fiche = sceller(SIREN, SCORE, 2027, PHRASE, tmp_path)
    rangs, lue = ouvrir(2027, PHRASE, tmp_path)
    assert lue == fiche and rangs[100] == 1 and fiche["societes"] == 4 and fiche["attendu"] == 1
    assert b"siren" not in (tmp_path / "classement_2027.chiffre").read_bytes() and len(fiche["empreinte"]) == 64


def test_mauvaise_cle(tmp_path):
    sceller(SIREN, SCORE, 2027, PHRASE, tmp_path)
    with pytest.raises(SystemExit, match="n'ouvre pas"):
        ouvrir(2027, "une autre phrase secrète", tmp_path)


def test_liste_remplacee(tmp_path):
    """Si on remplace la liste après coup, l'empreinte publiée ne correspond plus."""
    fiche = sceller(SIREN, SCORE, 2027, PHRASE, tmp_path)
    sceller(SIREN, SCORE[::-1], 2027, PHRASE, tmp_path)
    (tmp_path / "empreinte_2027.json").write_text(json.dumps(fiche))
    with pytest.raises(SystemExit, match="empreinte"):
        ouvrir(2027, PHRASE, tmp_path)


def test_compter():
    rangs = pd.Series(range(1, 101), index=range(1001, 1101))  # 100 sociétés, la 1001 est la plus fragile
    chutes = pd.DataFrame({"siren": [1002, 1050, 1010, 9999], "date_jugement": [date(2027, 1, 4), date(2027, 1, 4), date(2027, 1, 5), date(2027, 1, 6)]})
    releves = compter(rangs, chutes)
    assert [(r["jour"], r["chutes"], r["trouvees"], r["hors_photo"]) for r in releves] == [("2027-01-04", 2, 1, 0), ("2027-01-05", 3, 2, 0), ("2027-01-06", 3, 2, 1)]
    assert compter(rangs, chutes, pas=2)[-1] == releves[-1]
