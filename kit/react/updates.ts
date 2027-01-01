/**
 * Suivi des nouvelles versions d'une PWA, sans React ni dépendance.
 *
 * Le nouveau service worker attend en arrière-plan ; il ne prend la main, et la
 * page ne se recharge, que lorsque l'utilisateur le demande. Voir `pwa/README.md`.
 */

export interface ReleaseItem {
  title: string
  text: string
}

export interface Release {
  /** Identifiant unique, la date par exemple. */
  id: string
  items: ReleaseItem[]
}

export interface UpdateState {
  /**
   * `update` : version à charger · `news` : version déjà chargée, nouveautés
   * pas encore vues · `done` : rechargement réussi · `none` : rien à dire.
   */
  kind: "none" | "update" | "news" | "done"
  loading: boolean
  news: Release[]
}

export interface UpdateOptions {
  /** Liste des nouveautés, la plus récente en premier. `null` pour s'en passer. */
  newsUrl?: string | null
  /** Intervalle de vérification, en ms. Défaut : 15 minutes. */
  checkEvery?: number
  /** Clé localStorage de la dernière nouveauté vue. */
  storageKey?: string
  /** Enregistrer un travail en cours. Renvoyer `false` annule le rechargement. */
  beforeReload?: () => void | boolean | Promise<void | boolean>
}

type KeyValue = Pick<Storage, "getItem" | "setItem" | "removeItem">

/** Accès au navigateur, remplaçable dans les tests. */
export interface UpdateEnv {
  container: ServiceWorkerContainer | undefined
  local: KeyValue
  session: KeyValue
  fetchJson: (url: string) => Promise<unknown>
  reload: () => void
  /** Appelle `listener` quand l'app revient au premier plan. */
  onVisible: (listener: () => void) => () => void
}

export interface UpdateWatcher {
  getState: () => UpdateState
  subscribe: (listener: () => void) => () => void
  start: () => () => void
  reload: () => Promise<void>
  dismiss: () => void
}

export const IDLE_STATE: UpdateState = { kind: "none", loading: false, news: [] }

const RELOADED_KEY = "aura-reloaded"
const MIN_GAP_MS = 60_000
const ACTIVATION_TIMEOUT_MS = 4_000
const DONE_MS = 3_000

/** Ne garde que les entrées bien formées : le fichier est écrit à la main. */
export function parseReleases(data: unknown): Release[] {
  if (!Array.isArray(data)) return []
  return data.flatMap((entry: Partial<Release> | null) => {
    if (typeof entry?.id !== "string" || !Array.isArray(entry.items)) return []
    const items = entry.items.filter(
      (item: Partial<ReleaseItem> | null) =>
        typeof item?.title === "string" && typeof item.text === "string",
    )
    return items.length > 0 ? [{ id: entry.id, items }] : []
  })
}

/** Nouveautés manquées ; si la dernière vue est inconnue, seulement la plus récente. */
export function unseenReleases(
  releases: Release[],
  seenId: string | null,
): Release[] {
  const index = releases.findIndex((release) => release.id === seenId)
  return releases.slice(0, index === -1 ? 1 : index)
}

/** Stockage qui n'échoue jamais (navigation privée, quota). */
function safeStorage(pick: () => Storage): KeyValue {
  const attempt = <T>(action: (storage: Storage) => T, fallback: T): T => {
    try {
      return action(pick())
    } catch {
      return fallback
    }
  }
  return {
    getItem: (key) => attempt((s) => s.getItem(key), null),
    setItem: (key, value) => attempt((s) => s.setItem(key, value), undefined),
    removeItem: (key) => attempt((s) => s.removeItem(key), undefined),
  }
}

function browserEnv(): UpdateEnv {
  return {
    container:
      typeof navigator === "undefined" ? undefined : navigator.serviceWorker,
    local: safeStorage(() => window.localStorage),
    session: safeStorage(() => window.sessionStorage),
    async fetchJson(url) {
      const fresh = new URL(url, window.location.href)
      // Un fichier mis en précache par Workbox serait servi dans son ancienne version.
      fresh.searchParams.set("fresh", String(Date.now()))
      const response = await fetch(fresh, {
        cache: "no-store",
        signal: AbortSignal.timeout(4_000),
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.json()
    },
    reload: () => window.location.reload(),
    onVisible(listener) {
      const onChange = () => {
        if (!document.hidden) listener()
      }
      document.addEventListener("visibilitychange", onChange)
      return () => document.removeEventListener("visibilitychange", onChange)
    },
  }
}

export function createUpdateWatcher(
  options: UpdateOptions = {},
  env: UpdateEnv = browserEnv(),
): UpdateWatcher {
  const {
    newsUrl = "/whats-new.json",
    checkEvery = 15 * 60_000,
    storageKey = "aura-news-seen",
    beforeReload,
  } = options
  const { container, local, session } = env
  const listeners = new Set<() => void>()

  let state = IDLE_STATE
  let registration: ServiceWorkerRegistration | null = null
  /** Version annoncée, puis version écartée par l'utilisateur. */
  let announced: ServiceWorker | null = null
  let dismissed: ServiceWorker | null = null
  let requested = false
  let reloaded = false

  function setState(next: UpdateState) {
    state = next
    listeners.forEach((listener) => listener())
  }

  async function loadReleases(): Promise<Release[]> {
    if (!newsUrl) return []
    try {
      return parseReleases(await env.fetchJson(newsUrl))
    } catch {
      return [] // hors ligne ou fichier absent : la barre se passe de la liste
    }
  }

  function markSeen(releases: Release[]) {
    const latest = releases[0]
    if (latest) local.setItem(storageKey, latest.id)
  }

  function reloadOnce() {
    if (reloaded) return
    reloaded = true
    env.reload()
  }

  function start() {
    if (!container) return () => {}
    let stopped = false
    let doneTimer: ReturnType<typeof setTimeout> | undefined
    let lastCheck = Date.now()
    // Sans service worker actif, c'est la première visite : rien n'est « nouveau ».
    const firstVisit = !container.controller
    const cleanups: Array<() => void> = []

    function listen(target: EventTarget, type: string, listener: () => void) {
      target.addEventListener(type, listener)
      cleanups.push(() => target.removeEventListener(type, listener))
    }

    async function announce(worker: ServiceWorker | null) {
      if (worker && worker === dismissed) return
      announced = worker
      const news = unseenReleases(
        await loadReleases(),
        local.getItem(storageKey),
      )
      if (stopped || announced !== worker || state.loading) return
      clearTimeout(doneTimer)
      setState({ kind: "update", loading: false, news })
    }

    function track(worker: ServiceWorker | null) {
      if (!worker) return
      listen(worker, "statechange", () => {
        if (worker.state === "installed") void announce(worker)
      })
    }

    /** La version chargée est la dernière : confirmer, ou montrer ce qui a changé. */
    async function welcome() {
      const justReloaded = session.getItem(RELOADED_KEY) != null
      const releases = await loadReleases()
      if (stopped || announced || state.kind !== "none") return
      session.removeItem(RELOADED_KEY)
      const seenId = local.getItem(storageKey)
      if (justReloaded) {
        markSeen(releases)
        setState({ kind: "done", loading: false, news: [] })
        doneTimer = setTimeout(() => setState(IDLE_STATE), DONE_MS)
      } else if (firstVisit && seenId == null) {
        markSeen(releases)
      } else {
        const news = unseenReleases(releases, seenId)
        if (news.length > 0) setState({ kind: "news", loading: false, news })
      }
    }

    function check() {
      if (!registration || Date.now() - lastCheck < MIN_GAP_MS) return
      lastCheck = Date.now()
      registration.update().catch(() => {})
    }

    listen(container, "controllerchange", () => {
      if (requested) {
        reloadOnce()
      } else if (!firstVisit) {
        // Activée depuis un autre onglet : cette page est restée sur l'ancienne.
        dismissed = null
        void announce(null)
      }
    })

    void container.ready.then((ready) => {
      if (stopped) return
      registration = ready
      listen(ready, "updatefound", () => track(ready.installing))
      track(ready.installing)
      if (ready.waiting) void announce(ready.waiting)
      else void welcome()
    })

    const interval = setInterval(check, checkEvery)
    cleanups.push(
      () => clearInterval(interval),
      () => clearTimeout(doneTimer),
      env.onVisible(check),
    )

    return () => {
      stopped = true
      cleanups.forEach((cleanup) => cleanup())
    }
  }

  async function reload() {
    if (state.kind !== "update" || state.loading) return
    const current = state
    setState({ ...current, loading: true })
    let allowed: void | boolean
    try {
      allowed = await beforeReload?.()
    } catch (error) {
      console.error("Mise à jour : enregistrement impossible", error)
      allowed = false
    }
    if (allowed === false) {
      setState(current)
      return
    }

    markSeen(current.news)
    session.setItem(RELOADED_KEY, "1")
    requested = true
    const waiting = registration?.waiting
    if (!waiting) {
      reloadOnce()
      return
    }
    // `controllerchange` ne vient pas si la page n'était pas contrôlée.
    waiting.addEventListener("statechange", () => {
      if (waiting.state === "activated") reloadOnce()
    })
    setTimeout(reloadOnce, ACTIVATION_TIMEOUT_MS)
    waiting.postMessage({ type: "SKIP_WAITING" })
  }

  function dismiss() {
    if (state.loading) return
    if (state.kind === "update") dismissed = announced
    else markSeen(state.news)
    setState(IDLE_STATE)
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    start,
    reload,
    dismiss,
  }
}
