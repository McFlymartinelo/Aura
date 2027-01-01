# Corrections et composants communs (lots 1 et 2)

Statut : à valider. Rien n'est codé.

## Intention

Matchday, Orion, Vinora et Boréal réécrivent les mêmes briques ou corrigent les
mêmes défauts dans leur copie d'Aura. Une nouvelle app doit les recevoir
directement.

**Objectifs**

- Reporter dans Aura les défauts déjà corrigés ailleurs.
- Fournir le retour Android, les formulaires, les états d'écran et quatre hooks.

**Hors périmètre**

- Lot 3 : connexion par code, hors connexion, courbes, tutoriel, socle serveur.
- Toute modification de Matchday, Orion, Vinora, Boréal ou d'une autre app.
- Le champ « code d'inscription » que Vinora a ajouté à `AuthScreen`.
- `AppUpdateBar`, en cours dans la copie de travail.

**À éviter** : une nouvelle dépendance, un mot propre à une app (vin, sortie,
lampe), une couleur en dur, une API existante cassée.

## Approches

| Approche | Pour | Contre |
|---|---|---|
| Lot 1 seul | rapide | le retour Android reste à réécrire à chaque projet |
| **Lots 1 et 2 (choisi)** | sert à toutes les apps, aucune dépendance | plus de surface à maintenir |
| Les trois lots | tout d'un coup | modules optionnels à concevoir un par un |

Pour le retour Android, trois versions existent. Celle de Vinora est retenue :
elle est testée, indépendante du DOM et chaque écran se déclare lui-même. Celle
de Matchday observe toute la page, celle d'Orion dépend de ses stores.

## Lot 1 : corrections

| Sujet | Changement | Fichiers |
|---|---|---|
| Lignes de liste | titre et sous-titre sur deux lignes, coupés proprement ; contenu de droite dans `aura-row__trailing` | `ListRow.tsx`, `aura.css` |
| Zones tactiles | 44 px pour `aura-btn--sm`, `aura-chip`, `aura-seg__item`, la croix et l'action des notifications, la croix de `PwaInstallCard` ; zone agrandie autour de `aura-switch`, sans changer son dessin | `aura.css`, `notify.css`, `PwaInstallCard.tsx` |
| Champs date et heure | ne débordent plus sur téléphone | `aura.css` |
| Carte héro | textes secondaires lisibles en thème clair | `aura.css` |
| Notifications en bas | ne recouvrent plus la barre d'onglets | `notify.css` |
| Installation | l'événement du navigateur est gardé dès le chargement de `pwa.ts` et partagé entre les composants | `pwa.ts` |
| Brevo | `createBrevoMailer`, repris de Vinora avec ses tests | `mailer.mjs`, `index.mjs`, README auth |
| Code OTP | limite de 5 essais tenue même avec des demandes simultanées | `otp.mjs` |

**Installation.** L'événement est gardé sans bloquer la proposition du
navigateur tant qu'aucun composant n'utilise `usePwaInstall`. Une app qui
n'affiche pas la carte garde donc son comportement actuel.

**Code OTP.** Aujourd'hui, `verify` lit le compteur, compare, puis l'écrit. Le
nouvel ordre :

1. réserver un essai en une requête :
   `SET attempts = attempts + 1 WHERE id = ? AND attempts < ?` ;
2. refuser si `changes` ne vaut pas 1 ;
3. comparer le code ;
4. si le code est bon, le supprimer et n'accepter que si `changes` vaut 1, pour
   qu'il ne serve qu'une fois.

Les réponses et les codes d'erreur ne changent pas. `changes` est déjà renvoyé
par l'adaptateur SQLite ; le README indiquera qu'un adaptateur maison doit le
fournir. Son absence entraîne un refus, jamais un accès.

## Lot 2 : ajouts

### Retour Android

- `back-stack.ts` : la pile, sans React ni DOM.
- `useBackLayer(active, onBack, level?)` : tant que `active` est vrai, le retour
  appelle `onBack`. Niveaux fournis : `tab`, `view`, `detail`, `sheet`,
  `overlay`. Défaut : `view`.
- `Sheet` s'en sert par défaut. `closeOnBack={false}` le désactive.
- Un panneau non fermable (`dismissible={false}`) reste ouvert après un retour.
- Fermer avec la croix retire aussi l'étape de l'historique.
- L'état d'historique posé par un routeur est conservé, pas remplacé.
- Aucun accès à `window` à l'import, pour le rendu serveur.

### Formulaires

| Composant | Rôle |
|---|---|
| `FormSheet` | panneau avec champs, bouton d'envoi, suppression facultative, erreur et chargement |
| `Check` | case ronde, zone de 44 px |
| `CheckRow` | case, titre, détail ; toucher le texte peut ouvrir la ligne |
| `Stepper` | nombre réglable avec − / + ou au clavier, bornes, pas et unité |

`FormSheet` appelle `onSubmit`. `true` ferme, `false` laisse ouvert sans message,
un texte s'affiche comme erreur. Si `onSubmit` échoue, un message général
s'affiche et le détail technique n'est pas montré. Pas de fermeture pendant
l'envoi. Aucun lien avec `zod`.

`Stepper` accepte la virgule française, ne perd pas une saisie incomplète comme
« 57, » et n'émet jamais une valeur hors bornes.

### États d'écran

| Composant | Rôle |
|---|---|
| `Page` | titre, sur-titre, retour et action ; le titre reçoit le focus au changement d'écran |
| `LoadingCard` | squelette annoncé aux lecteurs d'écran |
| `ErrorCard` | message et bouton « Réessayer » |
| `ActionError` | erreur près du bouton concerné |

`Page` reçoit `onBack` et ne dépend d'aucun routeur. Le premier écran ne prend
pas le focus. Le titre de l'onglet change seulement si `documentTitle` est donné.

### Hooks

| Hook | Rôle |
|---|---|
| `usePolling(fn, delay, { enabled })` | relance `fn` après la fin du tour précédent ; pause app cachée, relance immédiate au retour |
| `useWakeLock(active)` | garde l'écran allumé, redemande au retour, sans effet si le navigateur refuse |
| `useMediaQuery(query)` | suit une requête média, compatible rendu serveur |
| `useDevice()` | `phone`, `tablet` ou `desktop` |

Seuils de `useDevice` : tablette à partir de 600 px de large **et** 450 px de
haut, ordinateur à partir de 1280 px avec la même hauteur. Un téléphone couché
reste un téléphone.

## Contraintes

- Aucune dépendance. Styles avec les tokens `--aura-*`, préfixe `aura-`.
- Textes en français par défaut, remplaçables par des props.
- Chaque ajout est exporté par `index.ts` et installable avec `aura add`, avec
  les fichiers dont il dépend. `aura list` affiche les composants.
- Le travail en cours sur `AppUpdateBar` touche les mêmes fichiers (`aura.css`,
  `index.ts`, `cli/aura.mjs`, docs). On ajoute autour, sans l'écraser ni le
  commiter. Aucun commit sans demande.
- Code repris de tes projets : seulement les parties génériques, renommées.

## Changements visibles pour une app qui met à jour sa copie

- Petits boutons, puces et segments un peu plus hauts.
- Le retour du téléphone ferme un `Sheet` ouvert.

Les apps existantes ne bougent pas tant qu'on ne met pas leur copie à jour.

## Vérification

- **Tests Node** : pile de retour, tours de `usePolling`, lecture des nombres de
  `Stepper`, seuils de `useDevice`, événement d'installation reçu tôt, Brevo
  avec un faux `fetch`, `aura add` pour chaque ajout.
- **OTP** : vingt essais simultanés sur une base asynchrone ne donnent que cinq
  comparaisons ; deux envois simultanés du bon code ne donnent qu'un accès. Le
  test doit échouer avant la correction.
- **Composants** : typage et rendu dans une app temporaire hors du dépôt, avec
  une version de React déjà installée. Contrôle à 375 px, en clair et en sombre,
  au clavier et avec le retour du navigateur.
- `npm test` et `npm run security` passent. `npm run test:express` si Express est
  disponible.
- Le vrai geste Android reste à essayer sur ton téléphone.

## Documentation

`README.md`, `AURA-RECAP.md`, `CHANGELOG.md` (« Non publié »), README auth et PWA,
skill `aura-mobile`. Le numéro de version ne change pas.

## Laissé à la réalisation

Découpage interne des fichiers, noms des classes CSS et ordre des tâches.
