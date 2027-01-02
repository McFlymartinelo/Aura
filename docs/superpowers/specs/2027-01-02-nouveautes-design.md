# Sept nouveautés : lignes, hors connexion, données, grand écran

Statut : validé sur la maquette `mockups/nouveautes.html` (« Ajoute tout »).

## Intention

Les autres apps réécrivent ces briques, ou s'en passent. Aura les fournit, sans
dépendance et sans mot propre à une app.

**Hors périmètre** : modifier une app existante, fournir le serveur de la file
d'envoi, tracer plusieurs séries sur un même graphique.

## Approches

| Approche | Pour | Contre |
|---|---|---|
| Ajouter des bibliothèques | rapide | dépendances, style à refaire |
| Un module opt-in par sujet | kit de base léger | sept installations à gérer |
| **Dans `kit/react` (choisi)** | `aura add` suffit, comme le reste | plus de surface à maintenir |

## Décisions

- **Logique séparée de React** : `undo`, `outbox`, `chartMath`, `month`,
  `filters`, `sort`, `swipe`, `tourPlace` se testent avec Node seul.
- **Annuler plutôt que confirmer.** `ConfirmSheet` est réservé à ce qui est
  définitif. `commit` part à la fin du délai ; s'il échoue, l'élément revient.
- **Un geste n'est jamais le seul chemin** : `SwipeRow` affiche toujours « … ».
- **File d'envoi** : `localStorage`, relu avant chaque écriture pour que deux
  onglets ne s'écrasent pas ; un seul onglet envoie à la fois (Web Locks). Un
  envoi coupé repart avec le même `id`, que le serveur doit reconnaître.
- **Conflit** : jamais résolu d'office. Les changements suivants du même élément
  attendent, les autres passent.
- **Graphiques** : une seule série, une seule échelle, valeurs aussi en tableau.
- **Dates** en texte « 2026-12-31 », calculées en UTC : pas de décalage.
- **Largeur** : `DataList` et `SplitView` mesurent leur conteneur, pas l'écran.
- `aura-frame` reste le défaut ; `AdaptiveShell` est un choix de l'app.
