"""
Le relevé du jour : parmi les sociétés tombées cette année, combien étaient classées fragiles avant qu'elle commence ?

    SISMO_CLE="..." python -m modele.relever 2027

N'écrit que des totaux dans site/donnees/scelle.json. Aucun SIREN ne sort d'ici.
"""

import json
import os
import sys
from pathlib import Path

from collecte.outils import dire
from modele.photographier import ouvrir_base
from modele.sceller import ouvrir

SORTIE = Path("site/donnees/scelle.json")


def compter(rangs, chutes, pas=1):
    """
    rangs : SIREN -> rang au classement. chutes : une ligne par société tombée (siren, date_jugement).
    Rend les totaux cumulés, un jour sur "pas", et toujours le dernier jour.
    """
    chutes = chutes.sort_values("date_jugement", kind="stable").reset_index(drop=True)
    rang = chutes.siren.map(rangs)
    total = len(rangs)
    chutes["connue"] = rang.notna()
    for part in (1, 5, 10, 20):
        chutes[f"p{part}"] = rang <= total * part / 100
    colonnes = ["connue", "p1", "p5", "p10", "p20"]
    par_jour = chutes.groupby("date_jugement")[colonnes].sum().astype(int).cumsum()
    par_jour["hors_photo"] = (~chutes.connue).groupby(chutes.date_jugement).sum().astype(int).cumsum()
    choisis = par_jour.iloc[[i for i in range(len(par_jour)) if i % pas == pas - 1 or i == len(par_jour) - 1]]
    return [{"jour": str(jour)[:10], "chutes": int(r.connue), "trouvees": int(r.p10), "parts": [int(r.p1), int(r.p5), int(r.p10), int(r.p20)], "hors_photo": int(r.hors_photo)}
            for jour, r in choisis.iterrows()]


def chutes_de(con, annee):
    return con.execute("SELECT siren, date_jugement FROM defaillances WHERE year(date_jugement) = ?", [annee]).df()


def relever(annee, phrase, sortie=SORTIE):
    rangs, fiche = ouvrir(annee, phrase)
    chutes = chutes_de(ouvrir_base(), annee)
    ancien = json.loads(sortie.read_text(encoding="utf-8")) if sortie.exists() else {}
    bilan = {**ancien, **fiche, "releves": compter(rangs, chutes) if len(chutes) else []}
    sortie.write_text(json.dumps(bilan, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    dernier = bilan["releves"][-1] if bilan["releves"] else None
    dire(f"relevé {annee} : {dernier or 'aucun jugement pour le moment'}")


if __name__ == "__main__":
    relever(int(sys.argv[1]), os.environ.get("SISMO_CLE", ""))
