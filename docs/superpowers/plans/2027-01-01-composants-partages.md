# Corrections et composants communs : plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** livrer les lots 1 et 2 dans le kit Aura.

**Architecture:** la logique testable vit dans des fichiers `.ts` sans React ;
les hooks et composants sont de fines enveloppes. `aura add` suit les imports.

**Tech Stack:** Node ≥ 22.5 (`node --test`), React, CSS, aucune dépendance.

**Spec:** `docs/superpowers/specs/2027-01-01-composants-partages-design.md`

## Global Constraints

- Aucune dépendance ; tokens `--aura-*` ; classes `aura-` ; textes français remplaçables.
- Aucun accès à `window` à l'import sans garde.
- Aucun autre projet modifié. Aucun commit sans demande : les étapes « commit » sont omises.
- Noms de fichiers sans tiret (le CLI suit `from "./Nom"`).

## Review Focus

- Retour pressé pendant un envoi de `FormSheet` : le panneau reste ouvert (tâche 6).
- `history.go` sans `popstate` : la pile ne reste pas bloquée (tâche 3).
- Double libération d'une couche : aucune autre couche retirée (tâche 3).
- `0,1 + 0,2` dans `Stepper` : affiche 0,3 (tâche 5).
- `delay` nul ou invalide dans `usePolling` : un seul tour, pas de boucle folle (tâche 4).

### Task 1: Auth

**Files:** `kit/auth/server/{otp,mailer,index}.mjs`, `kit/auth/README.md`,
tests `kit/auth/server/test/{security,mailer}.test.mjs`, `package.json`

**Produces:** `createBrevoMailer({ apiKey, senderEmail, senderName, appName, accent, fetch })`

- [ ] Test : 20 mauvais codes simultanés sur une base asynchrone → exactement 5 `otp_invalid`, puis le bon code est refusé.
- [ ] Test : 2 envois simultanés du bon code → un seul `ok`.
- [ ] Test : un adaptateur sans `changes` → erreur, jamais `ok`.
- [ ] Vérifier que les deux premiers échouent, réserver l'essai avant comparaison, vérifier qu'ils passent.
- [ ] Brevo : tests de Vinora avec des adresses d'exemple, puis code.

### Task 2: Styles, lignes, installation

**Files:** `kit/aura.css`, `kit/notify/notify.css`, `kit/react/{ListRow,PwaInstallCard}.tsx`,
`kit/react/{installPrompt,pwa}.ts`, test `tests/install.test.mjs`

**Produces:** `createInstallStore(target: EventTarget)` → `{ subscribe, getState, install }`,
état `{ event, installed }`

- [ ] Tests : événement reçu avant tout abonné conservé ; `preventDefault` seulement avec un abonné ; `appinstalled` le vide ; `install` renvoie `unavailable` sans événement.
- [ ] Code, puis styles du tableau « Lot 1 ».

### Task 3: Retour

**Files:** `kit/react/{backStack,useBackLayer}.ts`, `kit/react/Sheet.tsx`, test `tests/back.test.mjs`

**Produces:** `createBackStack(port)` → `{ schedule, open(layer) => release, onPop }` ;
`BACK_LEVEL = { tab, view, detail, sheet, overlay }` ;
`useBackLayer(active: boolean, onBack: () => void, level?: number)` ; `Sheet.closeOnBack?: boolean`

- [ ] Cinq tests de Vinora, plus : couche refusant de fermer, double libération, `go` sans réponse.
- [ ] Code, branchement de `Sheet`.

### Task 4: Hooks

**Files:** `kit/react/{polling,usePolling,wakeLock,useWakeLock,useMediaQuery,device,useDevice}.ts`,
test `tests/hooks.test.mjs`

**Produces:** `createPoller(run, options)` → `{ start, stop, retime }` ;
`holdWakeLock(nav, doc)` → `release` ; `deviceFor(width, height)` → `"phone" | "tablet" | "desktop"`

- [ ] Tests : pas de chevauchement, pause cachée, reprise immédiate, erreur sans arrêt, délai nul.
- [ ] Tests : verrou redemandé au retour, relâché s'il arrive après l'arrêt, refus sans erreur.
- [ ] Tests : 599×900 et 844×390 `phone`, 600×450 et 1279×800 `tablet`, 1280×800 `desktop`.
- [ ] Code.

### Task 5: Saisie

**Files:** `kit/react/{Check,Stepper}.tsx`, `kit/react/number.ts`, `kit/react/icons.tsx`,
`kit/aura.css`, test `tests/number.test.mjs`

**Produces:** `parseNumber(text): number | null`, `stepNumber(value, delta, min, max)`,
`clampNumber(value, min, max)`, `Check`, `CheckRow`, `Stepper`

- [ ] Tests : « 57,5 » → 57.5 ; « 57, », « » et « abc » → `null` ; « 1 200 » → 1200 ; 0,1 + 0,2 → 0,3 ; bornes.
- [ ] Code et styles.

### Task 6: Panneau de formulaire et états d'écran

**Files:** `kit/react/{FormSheet,ActionError,Page,LoadingCard,ErrorCard}.tsx`, `kit/aura.css`, `kit/react/index.ts`

**Consumes:** `Sheet`, `Card`, `Skeleton`, `EmptyState`.

- [ ] Code ; comportement vérifié dans l'app temporaire (tâche 8).

### Task 7: CLI et documentation

**Files:** `cli/aura.mjs`, `tests/cli.test.mjs`, `README.md`, `AURA-RECAP.md`, `CHANGELOG.md`,
`kit/pwa/README.md`, `skills/aura-mobile/SKILL.md`

- [ ] Test : chaque ajout s'installe seul et tous ses imports relatifs existent ; `list` montre composants et hooks ; styles absents signalés.
- [ ] Code, documentation.

### Task 8: Vérification

- [ ] App temporaire hors dépôt : `tsc --strict`, puis parcours à 375 px, clair et sombre, clavier, retour du navigateur.
- [ ] `npm test`, `npm run security`, `npm run test:express` si Express est disponible.
