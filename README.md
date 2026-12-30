# Sismo

Qui va faire faillite dans un an ? 1 000 vraies entreprises françaises, une année qui passe, et un modèle qui essaie de deviner lesquelles vont tomber.

**[Voir la ville](https://hanislimani.github.io/Sismo/)**

![1 000 entreprises, 16 faillites, et les 100 que Sismo surveillait](docs/ville.jpg)

Une lumière, une entreprise. Un rideau rouge, une faillite. Un faisceau, une entreprise que le modèle avait mise sous surveillance le 1er janvier. En 2026, il en a vu venir 7 sur 16 en ne surveillant qu'une entreprise sur dix. Sur toute la France : 22 752 faillites sur 52 307.

## Ce qu'on y trouve

| | |
|---|---|
| L'année 2026 rejouée | 1 000 sociétés anonymes, tirées une par millième du classement, avec autant de faillites qu'en vrai |
| Un duel | Deux vraies entreprises, une seule est tombée. Le modèle désigne la bonne 82 fois sur 100 |
| Dix ans dans un métier | 561 162 sociétés suivies depuis leur création, dans 107 métiers |
| La suite des redressements | 23 234 redressements suivis cinq ans : 85 % finissent en liquidation |
| Vérifier une entreprise | Son histoire légale, lue en direct, et combien d'entreprises comme elle sont tombées |
| Vérifier ses clients | On colle jusqu'à 60 SIREN. La liste reste dans le navigateur |
| La prévision 2027 | Chiffrée avant le premier jugement de l'année, et comptée chaque matin |

Et pour travailler avec les données : un [rapport Power BI](powerbi) et un [connecteur MCP](connecteur) pour poser ses questions en français.

## Ce que les données racontent

| Question | Réponse |
|---|---|
| À quel âge tombe-t-on le plus ? | À 4 ans : 26 sur 1 000 dans l'année. À 20 ans, 7 |
| Faut-il regarder ses comptes ? | Publiés : 8 faillites sur 1 000 dans l'année. Déposés mais cachés : 13. Plus rien depuis deux ans : 31 |
| Quel signe est le pire ? | Une voisine tombée à la même adresse depuis moins de trois ans : 31 sur 1 000, contre 16 en moyenne |
| Lequel ne dit rien ? | Un changement de dirigeants : 16 sur 1 000, la moyenne |
| Et quand les signes s'ajoutent ? | De 10 sur 1 000 sans aucun signe à 66 avec cinq ou plus |
| Combien de restaurants tiennent dix ans ? | 40 sur 100. 29 ont fait faillite, 31 ont fermé autrement |
| Jusqu'où peut-on voir venir ? | Quatre ans avant leur chute, 45 % de celles qui existaient déjà étaient dans les 20 % les plus fragiles |

## Ce que valent les prévisions

Chaque 31 décembre, une photo de toutes les sociétés commerciales, avec seulement ce qui était publié ce jour-là. Le modèle apprend sur les photos passées, puis il est noté sur une année qu'il n'a jamais vue.

| Année prévue | 2024 | 2025 | 2026 |
|---|---|---|---|
| Chutes trouvées dans les 10 % les plus à risque | 44,4 % | 43,9 % | 43,5 % |
| Sociétés tombées parmi les 10 000 premières | 19,4 % | 18,9 % | 16,5 % |
| AUC | 0,82 | 0,82 | 0,82 |
| Chutes attendues | 50 900 | 55 600 | 55 200 |
| Chutes réelles | 52 239 | 52 366 | 52 307 |

Au hasard, ce serait 10 % des chutes, et 1,6 % de sociétés tombées. L'année 2026 compte les jugements parus jusqu'au 28 décembre.

Les réglages ont été choisis sur 2024 et 2025. L'année 2026 a été regardée pendant les essais, sans servir à les choisir. La seule note incontestable sera celle de 2027.

Sur 2026, face à d'autres façons de classer :

| | Chutes trouvées dans les 10 % | AUC |
|---|---|---|
| Au hasard | 10,0 % | 0,50 |
| Les sociétés sans comptes publiés d'abord | 13,4 % | 0,56 |
| Les métiers les plus touchés d'abord | 21,2 % | 0,68 |
| Les fonds propres les plus faibles d'abord | 13,0 % | 0,54 |
| La grille de score classique des banques | 38,9 % | 0,78 |
| Le modèle de Sismo | 43,5 % | 0,82 |

Et ce que devient la note quand on retire une famille d'indices :

| Sans | Chutes trouvées dans les 10 % | AUC |
|---|---|---|
| Dépôts de comptes | 38,6 % | 0,795 |
| Bilans | 40,9 % | 0,797 |
| Climat autour | 42,0 % | 0,808 |
| Établissements | 42,4 % | 0,811 |
| Changements publiés | 43,0 % | 0,813 |
| Rien, le modèle entier | 43,5 % | 0,817 |

### Ses défauts

Tout en haut, il est trop sûr de lui : dans le groupe le plus fragile, il annonçait 27,3 % de chutes, il y en a eu 16,5 %. Le site montre donc le taux d'un groupe, jamais une probabilité pour une société.

Sa note baisse un peu chaque année. Une piste, mesurée dans les données : les sociétés se cachent. En 2015, 27 % des comptes déposés étaient confidentiels. En 2026, 76 %.

### Face à l'outil de l'État

Signaux faibles suit surtout les entreprises de plus de 10 salariés, avec des données que l'État est seul à voir : effectifs, dettes et retards à l'Urssaf, chômage partiel, bilans déclarés aux impôts. D'après la [Cour des comptes](https://www.vie-publique.fr/files/rapport/pdf/304586.pdf) (septembre 2026, p. 33 et 34), 40 % de ses 2 800 alertes les plus fortes tombent dans les 18 mois, soit 19 % des chutes. Elle précise que ce chiffre est flatteur : il compte des entreprises déjà tombées le jour de l'alerte.

Dans des conditions proches (10 salariés et plus, 18 mois, aucune société déjà tombée), les 2 800 premières de Sismo font 19 % et 8 %. C'est nettement moins bien : les dettes à l'Urssaf ne sont pas publiques.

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
| `modele/` | Les photos de fin d'année, l'apprentissage, la note, la ville, la survie par métier, le scellé et le relevé quotidien |
| `publier/` | Les fichiers lus par le site et par Power BI |
| `site/` | La page, sans bibliothèque : HTML, CSS et WebGL2. [`shaders.js`](site/js/shaders.js) dessine les façades, [`simple.js`](site/js/simple.js) la même ville sans carte graphique |
| `connecteur/` | Le serveur MCP, en lecture seule |
| `powerbi/` | Le rapport, au format texte PBIP |
| `tests/` | Nettoyage, photos, scellé, connecteur, et les règles du site |

Tout tourne sur GitHub Actions, sans serveur : le [relevé](.github/workflows/quotidien.yml) chaque matin, la [collecte](.github/workflows/collecte.yml) chaque mois, l'[étude](.github/workflows/etude.yml) chaque 20 janvier, quand les derniers jugements de l'année sont parus. Les fichiers ne sont publiés que si tous les contrôles passent.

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
| Le tribunal n'est pas le siège | Le tribunal de Belfort juge aussi des sociétés du Doubs. Le Territoire de Belfort semblait deux fois plus touché que le reste du pays | Chaque société compte dans le département de son siège |
| Textes abîmés | « procÃ©dure » dans une partie des annonces de 2016 à 2018 | Réparés avant lecture |

À chaque passage, un test compare mes totaux sur douze mois à ceux de la Banque de France : 3 % d'écart au plus, sinon rien n'est publié. Et [`modele/recompter.py`](modele/recompter.py) recompte les chutes par un autre chemin, sans l'entrepôt : 52 307 sociétés en 2026, le même nombre à l'unité près.

## La prévision 2027

Le 29 décembre 2026, avant le premier jugement de l'année, le modèle a classé 3 378 003 sociétés de la plus fragile à la plus solide. Il attend 55 900 chutes en 2027.

```
SHA-256  1aea0b376e285f7e77640e56a9aa19bba42b033de704f5f81af3b45fa64bb7ef
```

Le classement est [publié chiffré](https://github.com/HaniSlimani/Sismo/releases/tag/prevision-2027) et son empreinte est dans [l'historique du dépôt](scelle/empreinte_2027.json). Chaque matin, le relevé ouvre le fichier, vérifie l'empreinte, compte les sociétés tombées et ne publie que des totaux. La note à tenir est celle de 2026 : 43,5 % des chutes dans les 10 % les plus fragiles.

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
