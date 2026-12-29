# Rapport Power BI

Trois pages : France (l'évolution et les secteurs), Territoires (régions et départements), Prévision (ce que vaut le modèle).

## Ouvrir

1. Télécharger le dépôt, puis ouvrir `Sismo.pbip` avec Power BI Desktop.
2. Cliquer sur Actualiser. À la première fois, choisir l'accès « Anonyme » : les fichiers sont publics.

Les tables sont lues à l'adresse du site, mise à jour chaque matin. Pour travailler sur ses propres fichiers, changer le paramètre `Adresse` (Transformer les données, Modifier les paramètres).

## Modèle

```
dim_date ─────────<  fait_chutes    >───── dim_secteur       une ligne par mois, secteur, département et type
                          │                    │
dim_departement ──────────┴──<  fait_societes >┘              sociétés en activité chaque fin d'année
modele_gain, modele_annees                                    sans relation : les notes du modèle
```

| Mesure | Ce qu'elle fait |
|---|---|
| Chutes sur 12 mois | Total glissant qui s'arrête au dernier mois complet, même si on filtre une date plus lointaine |
| Évolution sur un an | Les 12 mois affichés contre les 12 d'avant |
| Chutes pour 1 000 sociétés | Chutes de sociétés sur sociétés en activité. Les entrepreneurs individuels ne sont pas dans ce taux : on ne connaît pas leur nombre |
| Liquidées directement | Part des chutes qui commencent par une liquidation, sans période de redressement |

Un taux est toujours un total divisé par un total, jamais une moyenne de taux.
