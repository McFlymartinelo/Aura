# Aura

Design system **mobile-first** réutilisable pour applications web / PWA.
CSS d'abord, composants React sans dépendance, motion, PWA et CLI d'installation.

> Objectif : arrêter de repartir de zéro à chaque projet, et arrêter le
> « look AI » (dégradés violets, cartes dans des cartes, glassmorphism partout).

---

## Démarrage rapide

```bash
# Depuis le dossier Aura, vers n'importe quel projet
node cli/aura.mjs init --dir <chemin-projet> --stack vite --name "Mon App"

# Next.js
node cli/aura.mjs init --dir <chemin-projet> --stack next --name "Mon App"

# Lister les composants
node cli/aura.mjs list

# Ajouter un composant isolé
node cli/aura.mjs add Sheet,Segmented --dir <chemin-projet>
```

L'installateur copie `src/aura/` (CSS + React + PWA). Aucun build, aucun
package à installer.

Puis :

```tsx
import "./aura/aura.css"
import { ThemeProvider } from "./aura/react"

export function Root() {
  return (
    <ThemeProvider defaultTheme="system" defaultAccent="teal">
      <div className="aura-app">
        <div className="aura-frame">{/* … */}</div>
      </div>
    </ThemeProvider>
  )
}
```

---

## Pourquoi « copy-in » et pas un package npm ?

| Approche | Avantage | Inconvénient |
|---|---|---|
| Package npm | mises à jour centralisées | versions, build, conflits Tailwind |
| **Copy-in (Aura)** | zéro config, personnalisable, fonctionne partout | pas d'update automatique |

Aura est volontairement **copié dans le projet** : chaque app peut modifier ses
tokens et ses composants sans casser les autres. C'est le modèle shadcn/ui,
appliqué à un design system complet.

---

## Structure

```
Aura/
├── cli/aura.mjs              # init / add / list / theme
├── kit/
│   ├── aura.css              # tokens + base + composants + utilitaires
│   ├── react/                # primitives accessibles
│   ├── pwa/                  # manifest, head, icônes, offline, snippets
│   ├── auth/                 # serveur zéro-dép + écrans React
│   └── notify/               # notifications in-app + push VAPID
├── skills/aura-mobile/       # skill OpenCode / Claude Code
├── prompts/                  # prompts audit / hardening / pré-prod
├── scripts/security-check.mjs
├── SECURITY.md               # 14 attaques + verrous Aura
├── AGENTS.md                 # règles agents + anti prompt injection
├── DESIGN.md                 # règles de direction artistique
└── README.md
```

### Installer le skill

Copier `skills/aura-mobile/` dans le dossier de skills de l'agent :

```bash
# OpenCode (global)
~/.config/opencode/skills/aura-mobile/SKILL.md

# Claude Code (global)
~/.claude/skills/aura-mobile/SKILL.md

# Ou par projet
<projet>/.opencode/skills/aura-mobile/SKILL.md
```

---

## Tokens

Tout passe par des variables CSS. On ne code **jamais** `#00AEEF` dans un écran.

```css
--aura-bg, --aura-surface, --aura-surface-2
--aura-ink, --aura-ink-2, --aura-ink-3
--aura-line, --aura-line-strong
--aura-accent, --aura-accent-solid, --aura-accent-soft, --aura-accent-strong
--aura-success / --aura-warn / --aura-danger (+ -soft)
--aura-r-sm … --aura-r-2xl
--aura-shadow-1 … 3
--aura-ease-out / --aura-ease-spring
--aura-safe-top (via env())
```

### Thème

```html
<html data-theme="light" data-accent="teal">
```

- `data-theme` : `light` | `dark` (ou géré par `ThemeProvider` + `system`).
- `data-accent` : `teal`, `ocean`, `indigo`, `violet`, `rose`, `amber`, `lime`, `mono`.

Accent sur mesure :

```bash
node cli/aura.mjs theme 265 --name violet
```

---

## Composants React

| Composant | Rôle |
|---|---|
| `ThemeProvider`, `useTheme` | thème clair/sombre/système + accent |
| `Screen`, `AppBar` | structure d'écran, barre haute |
| `BottomTabs` | tab bar flottante, clavier + badges + CTA, variante `capsule` |
| `Card` | surface, `soft`, `flat`, `hero` |
| `Button`, `IconButton` | 5 variantes, 3 tailles, loading |
| `Field` (`Input`, `Select`, `Textarea`) | labels, hints, erreurs, a11y |
| `Switch`, `Segmented`, `Chip`, `Badge` | contrôles |
| `Sheet` | bottom sheet avec piège de focus, fermé par le Retour du téléphone |
| `FormSheet` | formulaire dans un `Sheet` : envoi, erreur, chargement, suppression |
| `Check`, `CheckRow` | case à cocher ronde, ligne à cocher |
| `Stepper` | nombre réglable avec − / + ou au clavier |
| `Page` | titre, retour et action d'un écran ; gère le focus |
| `LoadingCard`, `ErrorCard`, `ActionError` | chargement, échec avec « Réessayer », erreur d'action |
| `SwipeRow` | ligne à glisser pour ses actions, avec un bouton « … » équivalent |
| `UndoBar`, `useUndo` | suppression annulable pendant quelques secondes |
| `ConfirmSheet` | confirmation d'une action définitive |
| `SearchField`, `Highlight` | recherche sans accents, mots trouvés surlignés |
| `FilterBar`, `FilterSheet`, `useFilters` | filtres actifs visibles, nombre de résultats avant de valider |
| `LineChart`, `BarChart` (fichier `Chart`), `Sparkline` | graphiques au doigt, au clavier et en tableau |
| `MonthGrid` | jour ou période, intensité par jour |
| `SyncBar`, `useOutbox`, `createOutbox` | changements gardés hors connexion puis envoyés |
| `ConflictSheet` | choix entre deux versions |
| `AdaptiveShell`, `SideNav` | menu latéral sur tablette et ordinateur, onglets sur téléphone |
| `SplitView`, `DataList` | liste et détail côte à côte, tableau triable ou liste |
| `Tour`, `useTour` | visite guidée, une seule fois par appareil |
| `Stat`, `ListRow`, `Avatar` | données et listes |
| `Skeleton`, `EmptyState` | chargement et vide |
| `PwaInstallCard` | installation PWA |
| `AppUpdateBar`, `useAppUpdate` | nouvelle version : nouveautés et rechargement choisi |
| `AuthScreen`, `AuthProvider`, `useAuth` | module auth (opt-in) : inscription, OTP, session |
| `NotifyProvider`, `useNotify` | module notify : styles instrument / bandeau / carte |
| `PushCard`, `usePush` | module notify : réglages push + diagnostic iOS / HTTPS |
| `useBackLayer` | le Retour du téléphone ferme un écran au lieu de quitter l'app |
| `usePolling`, `useWakeLock` | relecture régulière en pause si l'app est cachée, écran allumé |
| `useDevice`, `useMediaQuery` | téléphone / tablette / ordinateur, requête média |
| `motion.ts` | presets Motion + View Transitions |
| `pwa.ts` | install, online, app badge, service worker |

Les icônes sont optionnelles : `icons.tsx` fournit le minimum, mais l'app peut
passer n'importe quel `ReactNode` (Lucide, Phosphor…).

---

## Patterns d'écran

### 1. Coquille mobile

```tsx
<div className="aura-app">
  <div className="aura-frame">
    <AppBar title="Titre" actions={<IconButton label="Réglages">…</IconButton>} />
    <Screen>{/* contenu scrollable */}</Screen>
    <BottomTabs items={items} value={tab} onChange={setTab} />
  </div>
</div>
```

### 2. Barre du bas qui glisse

La variante `capsule` remplace le fond d'onglet par une pastille pleine qui
voyage d'un onglet à l'autre. La position est pilotée par
`--aura-tab-index` / `--aura-tab-count`, donc réutilisable telle quelle :

```tsx
<BottomTabs
  variant="capsule"
  items={items}
  value={tab}
  onChange={setTab}
/>
```

Pour un geste au doigt (drag + ressort), l'app hôte rend son propre
`.aura-tabbar__pill` et anime `transform` en JS — c'est ce que fait Drivly.
Règles : une seule pastille par barre, cibles ≥ 44 px, pill désactivée quand
le CTA central est ouvert.

### 3. Carte héro

Une seule par écran. Elle porte le chiffre le plus important, pas un slogan.

```tsx
<Card variant="hero">
  <p className="aura-hero__eyebrow">Ce mois-ci</p>
  <p className="aura-hero__value">1 359,22 €</p>
  <p className="aura-hero__meta">3 255 km · 5,26 L/100 km</p>
</Card>
```

### 4. Liste / timeline

```tsx
<div className="aura-timeline">
  <div className="aura-timeline__rail" />
  <div className="aura-timeline__item">
    <div className="aura-timeline__dot">…</div>
    <p className="aura-timeline__date">24 févr.</p>
    <h3 className="aura-h3">Plein diesel</h3>
  </div>
</div>
```

### 5. Bottom sheet

```tsx
<Sheet open={open} onClose={close} title="Filtrer" footer={<Button block>Appliquer</Button>}>
  …
</Sheet>
```

Un formulaire complet tient dans `FormSheet`. `onSubmit` renvoie `true` pour
fermer, un texte pour l'afficher comme erreur, `false` si l'échec est déjà
signalé ailleurs :

```tsx
<FormSheet
  open={open}
  onClose={close}
  title="Nouvelle tâche"
  onSubmit={async () => (await save(name)) ? true : "Ce nom existe déjà."}
>
  <Input label="Nom" value={name} onChange={(e) => setName(e.target.value)} />
</FormSheet>
```

Le serveur valide toujours les données de son côté.

**Retour du téléphone** : `Sheet` et `FormSheet` le gèrent déjà
(`closeOnBack={false}` pour s'en passer). Pour un onglet ou une fiche affichés
sans changer d'adresse :

```tsx
useBackLayer(tab !== "home", () => setTab("home"), BACK_LEVEL.tab)
useBackLayer(item !== null, () => setItem(null), BACK_LEVEL.detail)
```

Un écran qui a sa propre adresse n'en a pas besoin : le routeur s'en charge.

### 6. Supprimer et annuler

```tsx
const undo = useUndo({ onError: () => notify("Suppression impossible") })

function remove(item) {
  const before = items
  setItems(items.filter((other) => other.id !== item.id))
  undo.show({
    message: "Dépense supprimée",
    undo: () => setItems(before),
    commit: () => api.remove(item.id), // part à la fin du délai
  })
}

<SwipeRow label={item.title} actions={[
  { id: "remove", label: "Supprimer", danger: true, onSelect: () => remove(item) },
]}>
  <ListRow title={item.title} meta={item.amount} />
</SwipeRow>

<UndoBar undo={undo} /> {/* juste au-dessus de BottomTabs */}
```

Si `commit` échoue, l'élément revient et `onError` est appelé. Appeler `useUndo`
dans un composant qui reste affiché : en le quittant, l'action devient définitive.

### 7. Hors connexion

```tsx
// Une seule file, créée hors du rendu. La clé contient le compte.
const outbox = createOutbox({
  storageKey: `depenses:${userId}`,
  async send(item, signal) {
    const response = await fetch("/api/depenses", {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", "Idempotency-Key": item.id },
      body: JSON.stringify(item.payload),
    })
    if (response.ok) return { status: "done" }
    if (response.status === 409) return { status: "conflict", remote: await response.json() }
    if (response.status === 400 || response.status === 422)
      return { status: "rejected", message: "Dépense refusée" }
    return { status: "retry" }
  },
})

outbox.add(expense, { key: expense.id })
<SyncBar outbox={outbox} onReview={(item) => setReview(item)} />
```

- **Le serveur doit reconnaître un `id` déjà traité** et répondre « réussi » sans
  l'appliquer deux fois : un envoi coupé peut avoir réussi.
- `key` garde l'ordre des changements d'un même élément.
- Élément bloqué : `outbox.retry(id, contenuCorrigé)` ou `outbox.discard(id)`.
- **À la déconnexion, appeler `outbox.clear()`.** La file est en clair dans
  `localStorage` : ni mot de passe, ni donnée sensible.
- Le service worker s'occupe des fichiers de l'app ; cette file, des envois.

### 8. Grand écran

`aura-frame` garde un cadre de téléphone sur ordinateur. Pour occuper la place :

```tsx
<AdaptiveShell title="Mon App" items={items} value={tab} onChange={setTab}
  notice={<UndoBar undo={undo} />}>
  <AppBar title="Dépenses" />
  <SplitView detail={item && <Detail item={item} />} detailTitle={item?.title ?? "Détail"}
    onClose={() => setItem(null)}>
    <DataList
      label="Dépenses"
      rows={rows}
      rowKey={(row) => row.id}
      columns={[
        { id: "title", label: "Dépense", value: (row) => row.title },
        { id: "place", label: "Lieu", value: (row) => row.place, optional: true },
        { id: "amount", label: "Montant", value: (row) => row.amount, render: (row) => euro(row.amount), numeric: true },
      ]}
      row={(row) => ({ title: row.title, subtitle: row.place, meta: euro(row.amount) })}
      onSelect={setItem}
      selectedKey={item?.id}
    />
  </SplitView>
</AdaptiveShell>
```

---

## PWA

Le kit fournit :

- `manifest.webmanifest` avec `id`, `scope`, `display_override`, icônes.
- `head.snippet.html` : meta iOS/Android, fonts, script anti-flash de thème.
- `vite-plugin-pwa.snippet.ts.txt` : configuration Vite (à renommer en `.ts`
  une fois copiée dans le projet).
- `next-manifest.ts.txt` : manifest Next.js App Router.
- `offline.html` autonome.
- `icons/aura-icon.svg` + maskable, à convertir en PNG :

```bash
npx @vite-pwa/assets-generator --preset minimal public/aura-icon.svg
```

Détails : `kit/pwa/README.md`.

---

## Authentification (module opt-in)

`kit/auth/` fournit le parcours complet : inscription, connexion, code OTP par
email, mot de passe oublié, session et profil.

```bash
node cli/aura.mjs add auth --dir <projet>
# ou
node cli/aura.mjs init --dir <projet> --stack vite --auth
```

- **Serveur** : zéro dépendance. `crypto.scrypt`, tokens HMAC, `node:sqlite`,
  mailer pluggable (Resend et Brevo fournis, ou ta propre fonction). Adaptateurs
  **Express**, **Web standard** (Next, Hono, Bun, Workers) et **node:http**.
- **Écrans** : `AuthScreen` + `AuthProvider` + `useAuth`, dans le style Aura.
- **Sécurité** : cookie `httpOnly` par défaut, révocation des sessions au
  changement de mot de passe, OTP hashé, rate limit, anti-énumération.

```tsx
import "./aura/auth/auth.css"
import { AuthProvider, AuthScreen, createHttpAuthClient } from "./aura/auth/react"

const client = createHttpAuthClient({ baseUrl: "/api/auth" })

<AuthProvider client={client}>
  <AuthScreen appName="Mon App" />
</AuthProvider>
```

Détails, contrat d'API et limites : `kit/auth/README.md`.

---

## Notifications (module opt-in)

`kit/notify/` couvre l'in-app et le push Web, avec un style paramétrable :

```bash
node cli/aura.mjs add notify --dir <projet>
```

- **Styles** : `instrument` (rail d'accent, Android), `banner` (pleine largeur,
  iOS), `card`, ou `auto` (Android → instrument, iOS → banner).
- **In-app** : `NotifyProvider` + `useNotify`, durée, actions, `tag` de
  remplacement.
- **Push** : client VAPID, service worker prêt (`sw/push-sw.js`), serveur
  `createPushService` + `web-push`.
- **Réglages prêts** : `PushCard` (statut, Activer / Tester / Désactiver) et
  `usePush` ; `describePushContext()` explique la cause exacte (Safari hors
  PWA, iOS < 16.4, HTTP, navigateur non compatible).
- **Calendrier côté client** : les échéances sont calculées localement et
  envoyées au serveur ; il ne lit pas les données métier.
- **iOS app fermée** : le push passe par APNs (iOS 16.4+). Les notifications
  in-app et les rappels locaux, eux, ne fonctionnent qu’app ouverte. Piège
  Apple : `Topic` > 16 caractères → `400 BadWebPushTopic`, géré par le sender.
- **Mises à jour** : voir `kit/pwa/README.md` — `no-cache` sur le HTML/`sw.js`
  et `registerServiceWorker({ autoReload: true })`.

```tsx
import "./aura/notify/notify.css"
import { NotifyProvider, useNotify } from "./aura/notify/react"

<NotifyProvider appName="Mon App" style="auto">
  <App />
</NotifyProvider>
```

```tsx
import { PushCard } from "./aura/notify/react"

<PushCard
  appName="Mon App"
  getHeaders={() => ({ Authorization: `Bearer ${token}` })}
/>
```

Détails : `kit/notify/README.md`.

---

## Motion

- Courbes : `--aura-ease-out`, `--aura-ease-spring`.
- Entrées : `.aura-reveal`, `.aura-stagger`.
- Tactile : `.aura-press` (scale 0.975).
- Transitions de page : `withViewTransition(() => navigate(...))`.
- Toujours respecter `prefers-reduced-motion` (déjà géré).

Règle : **une** animation principale par écran. Le reste doit être silencieux.

---

## Accessibilité

- Cibles tactiles ≥ 44 px (`--aura-tap`).
- Focus visible global, jamais supprimé.
- `Sheet` : rôle dialog, focus trap, Échap, Retour, restitution du focus.
- Contraste : `--aura-accent-strong` pour le texte, `--aura-accent-solid` pour
  les fonds de bouton.
- Formulaires : label lié, `aria-invalid`, `aria-describedby`.
- Ne jamais transmettre une information uniquement par la couleur.

---

## Sécurité

Aura est livré avec ses garde-fous, mais chaque application doit fermer ses
propres portes (rôles, IDOR, prix, uploads, paiements…).

- **`SECURITY.md`** : les 14 attaques à tester, ce qui est déjà verrouillé, ce
  qui reste à faire.
- **`AGENTS.md`** : règles pour les agents de code, dont la défense contre la
  prompt injection.
- **`prompts/`** : prompts prêts à coller (audit, hardening, revue avant prod).

```bash
npm test              # tests auth + notify + mises à jour + sécurité
npm run security      # scan secrets et motifs à risque
npm run security:strict
npm run hooks:install # hook de pré-commit
```

Messages d'erreur génériques, cookies `HttpOnly` + `Secure`, OTP à essais
limités, requêtes SQL paramétrées, endpoints push limités : le détail est dans
`SECURITY.md`.

---

## Check-list avant livraison

- [ ] Testé à 360 px, 390 px, 430 px et desktop.
- [ ] Safe areas (encoche + barre gestuelle) vérifiées.
- [ ] Manifest + icônes + mode avion.
- [ ] Aucune couleur hexadécimale dans les écrans.
- [ ] Une seule carte héro, un seul accent.
- [ ] `prefers-reduced-motion` vérifié.
- [ ] Auth (si utilisée) : `AUTH_SECRET` fort, mailer réel, cookie `Secure`.
- [ ] Notifications (si utilisées) : VAPID configuré, test push réel app
      fermée, PWA iOS installée, diagnostic `PushCard` vert.
- [ ] PWA : `no-cache` sur HTML/manifest/sw.js et mise à jour testée après
      déploiement.
- [ ] Lighthouse : PWA installable, contraste OK.
- [ ] Build + typecheck + tests verts.
- [ ] `npm run security` vert, aucun `.env` / `.db` / clé dans Git.
- [ ] `SECURITY.md` parcouru : auth, IDOR, SQL, XSS, uploads, rate limit.

---

## Projet pilote : Drivly

Aura est dogfoodé sur **Drivly** (`Workspace/Perso/Drivly/drivly`), un carnet de
bord automobile local-first :

- direction **Precision / instrument**, accent teal ;
- carte héro mensuelle avec sparkline ;
- timeline affinée, tab bar à capsule glissante ;
- `src/aura/` copié par le CLI, tokens pontés vers Tailwind v4 dans
  `src/index.css` ;
- thème forcé en clair tant que le mode sombre n'est pas audité.

C'est la référence de ce à quoi doit ressembler une app Aura.

---

## Feuille de route

- [ ] Thème « liquid glass » avancé (réfraction, highlights).
- [ ] Tableaux de données responsive.
- [ ] Composants de graphes (sparkline, barres).
- [ ] Générateur de captures d'écran pour le manifest.
- [ ] Variante React Native / NativeWind.

---

## Licence

MIT — voir [LICENSE](./LICENSE). Réutilisation libre, y compris commerciale,
avec conservation de la mention de copyright.
