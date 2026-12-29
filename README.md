# Sismo

Un sismographe des faillites d'entreprises en France : 19 ans de jugements, 7 millions de sociétés, une prévision 2027 sous scellé.

**[Voir le site](https://hanislimani.github.io/Sismo/)**

![Le tracé des faillites depuis 2008](docs/trace.png)

Chaque ligne est une année, chaque secousse un jour d'audience. On voit les semaines des tribunaux, le creux d'août, le calme artificiel de 2020 et 2021, puis la remontée.

## Ce qu'on peut faire avec

| | |
|---|---|
| Chercher une société | Son histoire légale en une ligne, et combien de sociétés comparables sont tombées en un an |
| Vérifier une liste de clients | On colle jusqu'à 60 SIREN, Sismo dit lesquels regarder en premier. La liste reste dans le navigateur |
| Ouvrir le [rapport Power BI](powerbi) | Les défaillances par mois, secteur et département, à jour en un clic |
| Poser ses questions en français | Un [connecteur MCP](connecteur/serveur.py) branche l'entrepôt sur un assistant |
| Suivre la prévision 2027 | Une liste chiffrée avant le premier jugement de l'année, et un relevé chaque matin |

## Ce que valent les prévisions

Les notes définitives arrivent avec l'étude en cours.

## Comment c'est construit

```
BODACC          42 M annonces ─┐
SIRENE           7,4 M sociétés ├─> collecte/ ─> entrepot/ ──> modele/ ───> publier/ ─> site/
Bilans INPI      6,7 M bilans  ─┘   nettoyage    dbt, étoile   photos et    JSON, CSV   GitHub Pages
                                    en SQL       45 contrôles  LightGBM                 Power BI
```

| Dossier | Rôle |
|---|---|
| `collecte/` | Télécharge et nettoie. Une requête SQL par sorte d'annonce, aucun nom de personne gardé |
| `entrepot/` | Le projet dbt sur DuckDB : tables préparées, schéma en étoile, tests |
| `modele/` | Les photos de fin d'année, l'apprentissage, la note, le scellé et le relevé quotidien |
| `publier/` | Les fichiers lus par le site et par Power BI |
| `site/` | La page, sans bibliothèque : HTML, CSS, canevas |
| `connecteur/` | Le serveur MCP, en lecture seule |
| `powerbi/` | Le rapport, au format texte PBIP |
| `tests/` | Nettoyage, photos, scellé, connecteur, et les règles du site |

Tout tourne sur GitHub Actions, sans serveur : le [relevé](.github/workflows/quotidien.yml) chaque matin, la [collecte](.github/workflows/collecte.yml) chaque mois. Les fichiers ne sont publiés que si tous les contrôles passent.

## Les pièges des données

Ce sont eux qui ont pris le plus de temps.

| Piège | Ce qui se passait | Réponse |
|---|---|---|
| Jours et mois inversés | De 2008 à 2016, une annonce sur trois est datée du 10 mai au lieu du 5 octobre | Le numéro du journal donne la période, on remet à l'endroit |
| « Autre jugement » | Depuis 2025, des tribunaux y rangent leurs ouvertures de procédure. Il manquait plus de 10 % des chutes de 2026 | On lit le début du texte, avec les mêmes règles testées dans l'entrepôt et sur le site |
| Faux zéros | Un compte de résultat confidentiel est écrit 0 €, comme une société sans ventes | On remet du vide |
| Sociétés fantômes | 440 000 sociétés « actives » n'ont pas bougé depuis avant 2008. Elles flattaient le modèle | Hors de la photo et des taux |
| Bilans en avance | Le fichier donne la date de clôture, pas la date où le bilan est devenu public | Un bilan n'existe pour le modèle qu'à la parution de son dépôt, plus le retard réel du fichier |
| Fermetures antidatées | SIRENE enregistre une fermeture des semaines après, avec sa vraie date | On lit le répertoire tel qu'il était trois mois avant |
| Un passé réécrit | SIRENE corrige « emploie des salariés » après la chute d'une société. Vues d'aujourd'hui, celles tombées en 2025 avaient l'air vides avant de tomber : le modèle lisait l'avenir | L'indice est retiré. [`modele/fuites.py`](modele/fuites.py) cherche la même signature dans tous les autres |
| Textes abîmés | « procÃ©dure » dans une partie des annonces de 2016 à 2018 | Réparés avant lecture |

À chaque passage, un test compare mes totaux sur douze mois à ceux de la Banque de France : 3 % d'écart au plus, sinon rien n'est publié. Et [`modele/recompter.py`](modele/recompter.py) recompte les chutes par un autre chemin, sans l'entrepôt : 52 307 sociétés en 2026, le même nombre à l'unité près.

## La prévision 2027

Le classement sera scellé avant le premier jugement de l'année.

## Tout refaire chez soi

Python 3.13, 16 Go de mémoire.

```bash
pip install -r requirements.txt
gh release download donnees -R HaniSlimani/Sismo -p "*.parquet" -D donnees/final   # 1,1 Go
cd entrepot && dbt build && cd ..                                                  # une minute
python -m modele.photographier 2024-12-31                                          # une photo
python -m connecteur.serveur                                                       # poser ses questions en français
```

Repartir des sources plutôt que des fichiers publiés : lancer le workflow `collecte` avec `depuis = 2008`, environ 40 minutes.

## Limites et choix

La prévision porte sur les sociétés commerciales. Les entrepreneurs individuels et les associations sont comptés dans les totaux, jamais identifiés. Une société qui ferme sans passer par le tribunal n'est pas une chute.

Aucune liste de sociétés fragiles n'est publiée : l'annoncer peut suffire à les faire tomber. Le site montre des faits publics, et le taux d'un groupe de sociétés comparables. Les noms des dirigeants ne sont pas utilisés, même si leurs faillites passées aideraient sûrement le modèle : ce serait noter des personnes.

## Sources

[BODACC](https://bodacc-datadila.opendatasoft.com) (DILA), [SIRENE](https://www.data.gouv.fr/datasets/base-sirene-des-entreprises-et-de-leurs-etablissements-siren-siret) (INSEE), [ratios financiers](https://data.economie.gouv.fr/explore/dataset/ratios_inpi_bce/) et [détail des bilans](https://www.data.gouv.fr/datasets/donnees-financieres-detaillees-des-entreprises-format-parquet) (INPI, ministère du Travail, Signaux faibles), sous Licence Ouverte 2.0. Contours des départements : IGN, via [france-geojson](https://github.com/gregoiredavid/france-geojson). Totaux de contrôle : [Banque de France](https://www.banque-france.fr/fr/statistiques/entreprises/defaillances-dentreprises-2026-10). Police : B612, [licence OFL](site/polices/OFL.txt).

© 2026 Hani Slimani. Tous droits réservés sur le code et sur le site ; les données restent sous la licence de leurs producteurs.
