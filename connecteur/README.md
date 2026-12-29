# Poser ses questions en français

Un serveur [MCP](https://modelcontextprotocol.io) : l'assistant de votre choix peut chercher une société, lire son histoire légale et interroger l'entrepôt.

| Outil | Ce qu'il fait | Source |
|---|---|---|
| `chercher_societe` | Trouve une société par nom, SIREN ou SIRET | Annuaire des entreprises, en direct |
| `histoire_legale` | Jugements, comptes déposés, changements depuis 2008 | BODACC, en direct |
| `risque_du_groupe` | Combien de sociétés comparables sont tombées en un an | Fichiers du site |
| `compter_chutes` | Chutes par mois, département et secteur | Entrepôt local |
| `decrire_entrepot`, `interroger` | Les tables, puis une requête SQL | Entrepôt local |

Les trois premiers marchent tout de suite. Pour les autres, construire l'entrepôt (voir « Tout refaire chez soi » dans le [README](../README.md)).

## Le brancher

Dans le fichier de configuration de l'assistant (pour Claude : Paramètres, Développeur, Modifier la configuration) :

```json
{
  "mcpServers": {
    "sismo": {
      "command": "python",
      "args": ["-m", "connecteur.serveur"],
      "env": { "PYTHONPATH": "C:/chemin/vers/Sismo" }
    }
  }
}
```

## Ce qu'il refuse

L'entrepôt est ouvert en lecture seule, sans accès au réseau ni aux autres dossiers de la machine. Écrire, lire un autre fichier ou changer un réglage échoue : c'est [testé](../tests/test_connecteur.py). Le texte des jugements, qui nomme des juges et des mandataires, n'est jamais transmis.
