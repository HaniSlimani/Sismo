"""
Collecte du détail des bilans publics : les cases de la déclaration fiscale (« liasse »), publiées par Signaux faibles.

    python -m collecte.liasses

Une société moyenne remplit le formulaire complet (cases à lettres), une petite le formulaire simplifié (cases à chiffres).
On ramène les deux aux mêmes colonnes. Même quand le compte de résultat est confidentiel, le bilan reste lisible.
"""

import duckdb

from collecte.outils import DOSSIER_DONNEES, dire, ecrire_parquet, ouvrir, telecharger

ADRESSE = "https://www.data.gouv.fr/api/1/datasets/r/c4ac8f98-2c97-4417-9070-0cbb9de03875"

# colonne -> (case du formulaire complet, case du formulaire simplifié)
CASES = {
    "total_bilan": ("EE", "180"),
    "capital": ("DA", "120"),
    "capitaux_propres": ("DL", "142"),
    "pertes_reportees": ("DH", "134"),         # report à nouveau : les pertes accumulées des années passées
    "resultat": ("DI", "136"),
    "dettes": ("EC", "176"),
    "dettes_un_an": ("EG", None),
    "dettes_bancaires": ("DU", "156"),
    "decouvert": ("EH", None),                 # concours bancaires courants
    "comptes_associes": ("DV", "169"),
    "fournisseurs": ("DX", "166"),
    "dettes_fiscales_sociales": ("DY", None),  # impôts et cotisations pas encore payés
    "autres_dettes": ("EA", "172"),
    "provisions": ("DR", "154"),
    "tresorerie": ("CF-CG", None),
    "clients": ("BX-BY", None),
    "actif_circulant": ("CJ-CK", None),
    "immobilisations": ("BJ-BK", None),
    "produits": ("FR", "232"),
    "salaires": ("FY", "250"),
    "charges_sociales": ("FZ", "252"),
    "resultat_exploitation": ("GG", "270"),
    "interets": ("GR", "294"),
    "effectif": ("YP", "376"),
}


def requete(fichier, filtre="true"):
    colonnes = ",\n    ".join(
        f"CASE WHEN type_bilan = 'S' THEN {f'''liasse['{simple}']''' if simple else 'NULL'} ELSE liasse['{complet}'] END AS {nom}"
        for nom, (complet, simple) in CASES.items())
    ca = "CASE WHEN type_bilan = 'S' THEN coalesce(liasse['210'], 0)::BIGINT + coalesce(liasse['214'], 0) + coalesce(liasse['218'], 0) ELSE liasse['FL'] END"
    return f"""
SELECT
    siren::INTEGER        AS siren,
    date_cloture_exercice AS date_cloture,
    type_bilan,
    confidentiality       AS confidentialite,
    {ca} AS ca,
    {colonnes}
FROM '{fichier}'
WHERE type_bilan IN ('C', 'S') AND date_cloture_exercice BETWEEN DATE '2010-01-01' AND current_date AND {filtre}
QUALIFY row_number() OVER (PARTITION BY siren, date_cloture_exercice ORDER BY type_bilan, liasse['EE'] DESC NULLS LAST) = 1
ORDER BY 1, 2
"""


def collecter(sortie=DOSSIER_DONNEES / "liasses.parquet"):
    fichier = telecharger(ADRESSE, "/tmp/brut/liasses.parquet")
    dire(f"détail des bilans téléchargé, {fichier.stat().st_size / 1e6:.0f} Mo")
    con = ouvrir("11GB")
    ecrire_parquet(con, requete(fichier), sortie)
    fichier.unlink()


if __name__ == "__main__":
    print(duckdb.__version__)
    collecter()
