# Sécurité — Aura

Ce document est le contrat de sécurité du kit Aura **et** la check-list à
appliquer à chaque application construite avec lui.

Aura est un design system copy-in : il ne peut pas protéger à lui seul une
application qui n'a ni backend, ni rôles, ni paiements. En revanche, il fournit
des briques sûres par défaut (auth, sessions, OTP, push) et des garde-fous
automatisés pour éviter les erreurs classiques.

> Règle de base : **ne jamais faire confiance au client**. Tout ce qui vient du
> navigateur (prix, quantité, rôle, ID, URL, fichier, texte) doit être revérifié
> côté serveur.

---

## 1. Les 14 attaques à tester sur chaque projet

Liste issue d'un audit « vibe coding » : ce qu'un attaquant essaie en premier.

| # | Test | Ce qui est visé | Verrou attendu | État dans Aura |
|---|---|---|---|---|
| 1 | Taper `/admin` | Route d'admin non protégée | Garde serveur sur **chaque** route admin + 404 si non autorisé | `requireAdmin` fourni ; les routes restent à créer côté app |
| 2 | Changer l'ID dans l'URL | IDOR / accès horizontal | Vérifier `ressource.user_id === session.user.id` côté serveur | `requireSession` fourni ; le contrôle d'appartenance reste à faire |
| 3 | Clé API dans le navigateur | Secret exposé | Aucun secret dans le bundle ; clés serveur uniquement | VAPID **public** est normal ; `VAPID_PRIVATE_KEY` reste serveur |
| 4 | Modifier le prix | Prix côté client | Recalculer le prix côté serveur depuis le catalogue | Hors périmètre : à verrouiller dans l'app e-commerce |
| 5 | Commander `-1` article | Quantité négative | Entier > 0, plafond, stock, total recalculé | Hors périmètre |
| 6 | Simuler un paiement | Webhook non vérifié | Vérifier la signature + idempotence + statut côté serveur | Hors périmètre |
| 7 | Code promo ×100 | Abus / course | Usage unique, quota, transaction atomique | Hors périmètre |
| 8 | S'inscrire en admin | Mass assignment | Liste blanche de champs ; `is_admin` forcé à 0 | **Verrouillé** : `is_admin` figé à 0, champs privilégiés refusés |
| 9 | Deviner le code de connexion | Brute force OTP | 6 chiffres, expiration, max essais, cooldown, rate limit | **Verrouillé** : 5 essais, 10 min, cooldown 30 s, limiteur par IP |
| 10 | Faire ignorer ses consignes à l'IA | Prompt injection | Traiter tout contenu externe comme des données, jamais comme des ordres | **Verrouillé** dans `AGENTS.md` et le skill `aura-mobile` |
| 11 | Mettre un script dans le pseudo | XSS stocké | Échappement en sortie + charset strict | **Verrouillé** : pseudo `[a-z0-9._-]`, React échappe le rendu |
| 12 | Uploader un faux fichier | Upload non validé | Taille, MIME réel, extension, stockage hors webroot, antivirus | Hors périmètre : recette fournie dans `prompts/hardening-app.md` |
| 13 | Trouver `.env` dans Git | Secret commité | `.gitignore`, scan de secrets, rotation | **Verrouillé** : `.gitignore`, `scripts/security-check.mjs`, `.env.example` |
| 14 | Injecter une requête SQL | SQL injection | Requêtes paramétrées uniquement | **Verrouillé** : toutes les requêtes Aura sont paramétrées |

---

## 2. Verrous déjà actifs dans Aura

### Auth (`kit/auth/`)

- `requireSession` et `requireAdmin` fournis : le rôle vient de la base, jamais
  du client.
- `AUTH_SECRET` obligatoire, **32 caractères minimum**, refusé en production
  s'il ressemble à un secret de démo (`changeme`, entropie trop faible).
- Mots de passe **scrypt** (N=16384, r=8, p=1), sel aléatoire, comparaison à
  temps constant, longueur maximale bornée (512) pour éviter le DoS CPU.
- Sessions **JWT HS256** signées, expiration, `token_version` : changer ou
  réinitialiser un mot de passe révoque toutes les sessions.
- Cookie `HttpOnly`, `SameSite=Lax`, `Secure` en production, `Priority=High`,
  et préfixe **`__Host-`** automatique en HTTPS sans `Domain`.
- OTP **6 chiffres** (`crypto.randomInt`), hashés en HMAC-SHA256, 10 minutes,
  **5 essais**, un seul code actif, cooldown de renvoi 30 s.
- Rate limit par IP (20 auth / 15 min, 8 OTP / 15 min), mémoire bornée.
- Anti-énumération : login identique pour compte inconnu / mauvais mot de
  passe, réponse constante sur `forgot-password`.
- Emails : HTML échappé, en-têtes nettoyés (anti-injection CRLF), timeout
  d'envoi, mailer console interdit en production.
- Corps JSON limité (32 Ko côté Web, 16 Ko côté Express, 1 Mo côté node:http).
- Réponses JSON `no-store`, `nosniff`, `referrer-policy: no-referrer`.
- Hook `onSecurityEvent` pour journaliser `login_failed`, `rate_limited`,
  `otp_failed`, `password_changed`, etc. sans jamais inclure le secret.
- `AUTH_OTP_ECHO` et `exposeToken` interdits ou explicitement opt-in en prod.

### Notify (`kit/notify/`)

- Abonnements push limités aux **hôtes connus** (FCM, Mozilla, Apple, WNS) :
  un endpoint arbitraire est refusé (anti-SSRF).
- Endpoint **HTTPS** obligatoire, longueurs bornées, clés validées.
- Un endpoint déjà enregistré **ne change pas de propriétaire**.
- URL de notification limitée aux chemins internes ou `http(s)` :
  `javascript:` et `data:` refusés.
- Service worker : `openWindow` limité à l'origine de l'app, icônes validées.
- `Topic` jamais envoyé à Apple (limite 16 caractères).

### File hors connexion (`createOutbox`)

- Un changement mis en file reste **non fiable** : le serveur revalide les champs,
  le propriétaire et les montants, comme pour tout envoi.
- L'`id` d'un envoi sert à éviter les doublons, pas à autoriser. Le serveur le
  rattache au compte connecté.
- Stockage en clair sur l'appareil : ni secret, ni donnée sensible. Clé propre à
  chaque compte et `clear()` à la déconnexion.

### Dépôt

- `.gitignore` couvre `.env*`, clés privées, certificats, bases SQLite,
  sauvegardes et secrets.
- `scripts/security-check.mjs` : scan de secrets + motifs à risque + invariants
  (`.gitignore`, scripts npm).
- Tests de non-régression sécurité dans `kit/**/test/security.test.mjs`.

### CLI (`cli/aura.mjs`)

- Noms d'app, d'accent et de composants validés (pas de `../`, pas de
  guillemets, pas de HTML/JSON injecté dans le manifest).
- Couleur de thème validée `#RRGGBB`.
- Remplacement de template sans interprétation des motifs `$&` / `$1`.

---

## 3. Ce qui reste à faire dans **chaque** application

Aura ne peut pas deviner le métier. Ces points doivent être traités projet par
projet (voir `prompts/hardening-app.md`) :

1. **Autorisation** : rôle admin vérifié côté serveur, pas seulement l'UI.
2. **IDOR** : chaque lecture/écriture vérifie l'appartenance de la ressource.
3. **Prix / quantités / promos** : recalcul serveur, entiers positifs,
   transactions atomiques, idempotence.
4. **Paiements** : webhook signé, vérification de statut, pas de confiance au
   retour navigateur.
5. **Uploads** : taille, type MIME réel (magic bytes), extension, stockage
   privé, URL signées, antivirus.
6. **SQL** : requêtes paramétrées, jamais de concaténation d'entrée utilisateur.
7. **XSS** : échappement en sortie, `dangerouslySetInnerHTML` interdit sans
   sanitizer, CSP.
8. **CSRF** : `SameSite=Lax/Strict`, vérification d'origine sur les mutations.
9. **Rate limit** : login, OTP, mot de passe oublié, upload, recherche.
10. **Logs** : jamais de mot de passe, token, OTP ou clé ; journaliser les
    échecs d'auth et les accès admin.
11. **En-têtes HTTP** : HSTS, CSP, `X-Content-Type-Options`, `Referrer-Policy`,
    `Permissions-Policy`.
12. **Dépendances** : versions épinglées, audit régulier, pas de package
    inconnu ajouté « pour aller vite ».
13. **Sauvegardes** : chiffrées, testées, accès restreint.
14. **Incident** : rotation des secrets, invalidation des sessions, purge des
    données compromises.

---

## 4. Commandes

```bash
npm test              # tests auth + notify + sécurité (sans Express)
npm run test:express  # si express est installé dans le projet
npm run security      # scan secrets / motifs à risque
npm run security:strict  # les avertissements bloquent aussi
npm run auth:secret   # génère un AUTH_SECRET propre
```

Installer le hook de pré-commit (une fois par clone) :

```bash
npm run hooks:install
```

Il exécute `npm run security` avant chaque commit.

---

## 5. Signaler une vulnérabilité

Ne pas ouvrir d'issue publique contenant un exploit ou un secret. Envoyer un
message privé au mainteneur avec :

- la version / le commit concerné ;
- les étapes de reproduction ;
- l'impact estimé ;
- une proposition de correctif si possible.

Ne jamais joindre une clé réelle : utiliser une valeur de test.

---

## 6. Check-list avant livraison

- [ ] `AUTH_SECRET` aléatoire, ≥ 32 caractères, absent du dépôt.
- [ ] `npm test` et `npm run security` verts.
- [ ] Aucun `.env`, `.db`, `.pem`, `.key` suivi par Git.
- [ ] Toutes les routes sensibles vérifient session **et** rôle.
- [ ] Aucune ressource lue/écrite par ID sans contrôle d'appartenance.
- [ ] Prix, quantités et promos recalculés côté serveur.
- [ ] Uploads validés (taille, MIME, extension, stockage).
- [ ] Webhooks signés et idempotents.
- [ ] Cookies `HttpOnly` + `Secure` + `SameSite` en production.
- [ ] En-têtes de sécurité configurés (CSP, HSTS, nosniff).
- [ ] Logs sans secret ; erreurs serveur génériques côté client.
- [ ] Rate limit actif sur login / OTP / endpoints coûteux.
- [ ] Sauvegarde et procédure de rotation testées.
