# Journal

## Non publié

- **Lignes et annulation** : `SwipeRow`, `UndoBar`, `useUndo`, `ConfirmSheet`.
- **Hors connexion** : `createOutbox`, `useOutbox`, `SyncBar`, `ConflictSheet`. Le
  serveur doit reconnaître un `id` déjà traité ; vider la file à la déconnexion.
- **Recherche** : `SearchField`, `Highlight`, `FilterBar`, `FilterSheet`,
  `useFilters`.
- **Données** : `LineChart`, `BarChart`, `Sparkline`, `MonthGrid`, `DataList`.
- **Grand écran** : `AdaptiveShell`, `SideNav`, `SplitView`. `aura-frame` ne change
  pas.
- **Première visite** : `Tour`, `useTour`.
- `FormSheet` accepte `submitVariant` et `cancelLabel`.
- **Nouvelle version** : `AppUpdateBar` annonce une mise à jour et ses
  nouveautés (`whats-new.json`), et ne recharge qu'à la demande. Hook
  `useAppUpdate` pour un affichage sur mesure, `beforeReload` pour enregistrer
  un travail en cours. Mise en place dans `kit/pwa/README.md`.
- **Sécurité, codes OTP** : chaque essai est compté avant la comparaison. Des
  demandes simultanées pouvaient dépasser la limite de 5 essais, ou utiliser deux
  fois un même code, avec une base asynchrone (PostgreSQL, Turso…). Un adaptateur
  maison doit renvoyer `changes` dans `run()`, sinon la vérification échoue.
- **Retour du téléphone** : il ferme un `Sheet` ouvert au lieu de quitter l'app
  (`closeOnBack={false}` pour s'en passer). Hook `useBackLayer` pour les autres
  écrans.
- **Formulaires** : `FormSheet`, `Check`, `CheckRow`, `Stepper`.
- **États d'écran** : `Page`, `LoadingCard`, `ErrorCard`, `ActionError`.
- **Hooks** : `usePolling`, `useWakeLock`, `useMediaQuery`, `useDevice`.
- **Auth** : `createBrevoMailer`.
- **Corrections** : titre et sous-titre de `ListRow` superposés, champs date et
  heure trop larges sur téléphone, textes illisibles sur la carte héro en thème
  clair, notifications posées sur la barre d'onglets, proposition d'installation
  perdue quand la carte s'affiche tard.
- **Barre d'onglets** : elle reste à l'écran sur téléphone, même si le contenu est
  long. `Screen` doit être placé directement dans `aura-frame` ; c'est lui qui
  défile, et non plus la page.
- **Zones tactiles** : petits boutons, puces, segments et boutons des
  notifications passent à 44 px ; ces éléments sont donc un peu plus hauts.
- **CLI** : `aura add` accepte les hooks et signale les styles absents, `aura
  list` les affiche.
- **CLI** : `aura add` copie aussi les fichiers dont le composant a besoin, sans
  écraser ceux de l'app.
- Comportement par défaut de `registerServiceWorker()` inchangé.

## 0.5.0 — 2026-12-04

- **Sécurité** : nouvelle check-list `SECURITY.md` (14 attaques), règles
  `AGENTS.md` (prompt injection incluse) et prompts prêts à l'emploi dans
  `prompts/` (audit, hardening, revue avant prod).
- **Dépôt** : `.gitignore` durci (`.env*`, clés, certificats, SQLite, données),
  `.env.example`, scan `scripts/security-check.mjs`, hook de pré-commit,
  workflows GitHub `security` et `codeql`, Dependabot, template de PR.
- **Auth** : secret faible refusé en production, champ privilégié refusé
  (`isAdmin`, `role`, `tokenVersion`…), garde `requireAdmin` fournie, pseudo au
  charset strict `[a-z0-9._-]`, mot de passe de login borné, corps JSON limité
  côté Web, cookie `__Host-` automatique en HTTPS, `Priority=High`, journal
  `onSecurityEvent`, mémoire du rate limiter bornée, schéma SQL avec `CHECK`,
  SQLite en `trusted_schema=OFF` et fichier `0600`.
- **Notify** : endpoints push limités aux hôtes connus (anti-SSRF), HTTPS
  obligatoire, propriétaire d'un endpoint non écrasable, URL de notification
  sans `javascript:`, service worker limité à l'origine de l'app.
- **CLI** : noms d'app / accent / composant validés, couleur `#RRGGBB`,
  remplacement de template sans motifs `$&` / `$1`.
- **Tests** : `npm test`, `test:express`, `test:security` ; tests de
  non-régression sur secrets, mass assignment, XSS pseudo, taille de corps,
  SSRF push et URL de notification.

## 0.4.0 — 2026-11-13

- **Push iOS fiabilisé** : diagnostic `PushReason` (`ok`, `ios-install`,
  `ios-outdated`, `insecure`, `unsupported`), `describePushContext()` et
  `pushContextSummary()` pour des messages actionnables.
- Nouveau `usePush` (état + actions) et `PushCard` (carte de réglages prête :
  statut, diagnostic, Activer / Tester / Désactiver).
- Serveur : `topic` n’est jamais envoyé à Apple (limite de 16 caractères,
  `400 BadWebPushTopic`) ; `pushSendOptions()`, `isAppleEndpoint()` et
  `endpointHost()` exportés. Les erreurs d’envoi exposent `host`, `status` et
  `body` pour diagnostiquer un rejet.
- PWA : `registerServiceWorker()` accepte `scope`, `autoReload` et
  `checkUpdate` (`updateViaCache: "none"`, rechargement unique sur
  `controllerchange`).
- Nouveau `kit/pwa/cache-headers.snippet.mjs` (`no-cache` sur HTML, manifest et
  `sw.js`) + section « Cache et mises à jour ».
- Docs : push app fermée sur iOS, protocole de test, canaux in-app / local /
  serveur, piège Apple `Topic`.
- Tests : options d’envoi Apple/FCM, détail d’erreur 400 conservant
  l’abonnement.

## 0.3.1 — 2026-11-01

- `PushClient.test` renvoie `sent`, `failed` et `skipped` pour distinguer un
  envoi non confirmé d'un abonnement absent.
- Le test push utilise « Notifications activées » au lieu de « App — test ».

## 0.3.0 — 2026-11-01

- Nouveau module `kit/notify/` (opt-in) : notifications in-app et push Web.
- Trois styles (`instrument`, `banner`, `card`) + `auto` (Android/iOS), pilotés
  par `data-notify-style` et les tokens Aura.
- `NotifyProvider`, `useNotify`, client push VAPID (`createPushClient`),
  service worker prêt à importer.
- Serveur : `createPushService` (abonnements, calendrier, `sendDue`), schéma
  SQL, sender `web-push` optionnel.
- CLI : `aura add notify`, `aura init --notify`, `aura list` affiche les
  modules.
- Tests : calendrier, déduplication, abonnements expirés, validation.

## 0.2.1 — 2026-11-01

- Adaptateur `node:http` (`createNodeAuthHandler`) pour les serveurs sans
  Express.
- `registrationCode` : ferme la création de comptes à un serveur privé.
- Corrige les comptes créés sans vérification d'email : ils restaient non
  vérifiés et redemandaient un OTP à la connexion.
- Tests : adaptateur `node:http` et code d'inscription.

## 0.2.0 — 2026-11-01

- Nouveau module `kit/auth/` (opt-in) : inscription, connexion, code OTP par
  email, mot de passe oublié, session et profil.
- Serveur **zéro dépendance** : scrypt natif, JWT HS256 maison, OTP HMAC,
  `node:sqlite`, mailer pluggable (Resend fourni).
- Adaptateurs **Express** et **Web standard** (Next, Hono, Bun, Workers).
- Client React : `AuthProvider`, `useAuth`, `AuthScreen`, client HTTP typé,
  mode cookie httpOnly ou bearer.
- CLI : `aura add auth`, `aura init --auth`, `aura list` affiche les modules.
- Sécurité : révocation des sessions par `token_version`, anti-énumération,
  rate limit, mot de passe 8 caractères minimum, OTP hashé.
- Corrige l'encodage UTF-8 du CLI (accents et flèches).

## 0.1.2 — 2026-11-01

- `BottomTabs` reçoit `variant="capsule"` : une pastille pleine glisse sous
  l'onglet actif, pilotée par `--aura-tab-index` / `--aura-tab-count`.
- Nouvelle primitive `.aura-tabbar__pill` (accent-soft + filet interne).
- Drivly : barre du bas refondue — capsule au doigt avec ressort, CTA central
  en squircle 40 px qui dépasse de 6 px, libellés alignés sur une seule ligne.
  Le halo lumineux SVG est retiré (un seul effet porteur).
- `.aura-tabbar` reste à 62 px de haut : la barre gagne en lisibilité sans
  prendre plus de place au contenu.

## 0.1.1 — 2026-11-01

- Corrige `AppBarProps` (conflit de type sur `title` avec `HTMLAttributes`).
- Les snippets PWA sont livrés en `.ts.txt` : ils ne cassent plus le typecheck
  du projet hôte.
- Le CLI n'écrit plus `public/manifest.webmanifest` pour Vite et Next (le
  plugin ou `app/manifest.ts` s'en charge).
- Contraste : `--aura-ink-3` passe à 52 % de luminosité (≥ 4,5:1 sur surface).
- Ajout de `--aura-ink-3` corrigé, `.aura-spinner`, `.aura-skeleton--short`,
  `.aura-appbar--floating`, `.aura-tab__label`.
- Intégration Drivly terminée : coquille, héro, timeline, tab bar, formulaires,
  onboarding, rapports, rappels, PWA.

## 0.1.0 — 2026-11-01

- Première version.
- Tokens clair/sombre, 8 accents.
- 18 primitives React accessibles.
- CLI `init` / `add` / `list` / `theme`.
- PWA : manifest, head, icônes SVG, offline, snippets Vite et Next.
- Skill `aura-mobile`.
- Intégration pilote : Drivly.
