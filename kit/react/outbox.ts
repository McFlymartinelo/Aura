/**
 * File d'envoi hors connexion, sans React ni dépendance. Chaque changement est
 * gardé sur l'appareil, puis envoyé dans l'ordre dès que le réseau revient.
 *
 * Un envoi coupé peut avoir réussi : il repart avec le même `id`. Le serveur
 * doit donc reconnaître un `id` déjà traité et ne pas l'appliquer deux fois.
 */
export interface OutboxItem<T, R = unknown> {
  /** Identifiant unique et stable, à transmettre au serveur. */
  id: string
  payload: T
  /** Élément concerné : ses changements suivants attendent si celui-ci bloque. */
  key?: string
  createdAt: number
  /** `rejected` et `conflict` attendent une décision de l'utilisateur. */
  status: "waiting" | "rejected" | "conflict"
  /** Motif du refus. */
  message?: string
  /** Version du serveur, en cas de conflit. */
  remote?: R
}

export type SendResult<R = unknown> =
  | { status: "done" }
  /** Panne passagère : nouvel essai plus tard. Une erreur levée a le même effet. */
  | { status: "retry" }
  | { status: "rejected"; message?: string }
  | { status: "conflict"; remote: R }

export interface OutboxState<T, R = unknown> {
  items: OutboxItem<T, R>[]
  sending: boolean
  online: boolean
  /** Faux si l'appareil refuse d'enregistrer : fermer l'app perdrait la file. */
  saved: boolean
}

export interface OutboxOptions<T, R = unknown> {
  /** Clé de stockage. Y mettre l'identifiant du compte, pour ne rien mélanger. */
  storageKey: string
  send: (item: OutboxItem<T, R>, signal: AbortSignal) => Promise<SendResult<R>>
  /** Durée maximale d'un envoi, en ms. */
  timeout?: number
  onError?: (error: unknown) => void
}

/** Accès au navigateur, remplaçable dans les tests. */
export interface OutboxEnv {
  storage: () => Pick<Storage, "getItem" | "setItem" | "removeItem">
  online: () => boolean
  /** Exécute `task` si aucun autre onglet n'envoie déjà. Renvoie faux sinon. */
  lock: (name: string, task: () => Promise<void>) => Promise<boolean>
  listen: (handlers: {
    connection: () => void
    visible: () => void
    storage: (key: string | null) => void
  }) => () => void
}

export interface Outbox<T, R = unknown> {
  getState: () => OutboxState<T, R>
  subscribe: (listener: () => void) => () => void
  /** Lance la file. `useOutbox` s'en charge. */
  start: () => () => void
  /** Ajoute un changement et renvoie son `id`. */
  add: (payload: T, options?: { key?: string }) => string
  /** Renvoie un élément bloqué, avec un contenu corrigé si besoin. */
  retry: (id: string, payload?: T) => void
  /** Abandonne un changement : la version du serveur reste. */
  discard: (id: string) => void
  /** Vide la file. À appeler à la déconnexion du compte. */
  clear: () => void
}

/** État de départ, identique côté serveur. */
export const EMPTY_OUTBOX: OutboxState<never, never> = {
  items: [],
  sending: false,
  online: true,
  saved: true,
}

const RETRY_MIN_MS = 2_000
const RETRY_MAX_MS = 60_000
const LOCKED_RETRY_MS = 5_000
const STATUSES = ["waiting", "rejected", "conflict"]

/** Ignore les entrées abîmées : le stockage peut avoir été modifié. */
function parseItems<T, R>(raw: string | null): OutboxItem<T, R>[] {
  try {
    const data: unknown = JSON.parse(raw ?? "[]")
    if (!Array.isArray(data)) return []
    return data.filter(
      (item) =>
        typeof item?.id === "string" &&
        "payload" in item &&
        STATUSES.includes(item.status),
    )
  } catch {
    return []
  }
}

/** Premier élément à envoyer, sans dépasser un changement bloqué du même `key`. */
export function nextToSend<T, R>(
  items: OutboxItem<T, R>[],
): OutboxItem<T, R> | undefined {
  const blocked = new Set<string>()
  for (const item of items) {
    if (item.status !== "waiting") {
      if (item.key != null) blocked.add(item.key)
    } else if (item.key == null || !blocked.has(item.key)) {
      return item
    }
  }
  return undefined
}

/** `randomUUID` n'existe pas en HTTP, par exemple en test sur le réseau local. */
function createId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("")
}

function browserEnv(): OutboxEnv {
  return {
    storage: () => window.localStorage,
    online: () => navigator.onLine,
    async lock(name, task) {
      const locks: LockManager | undefined = navigator.locks
      if (!locks) {
        await task()
        return true
      }
      return locks.request(name, { ifAvailable: true }, async (lock) => {
        if (!lock) return false
        await task()
        return true
      })
    },
    listen({ connection, visible, storage }) {
      const onVisible = () => {
        if (!document.hidden) visible()
      }
      const onStorage = (event: StorageEvent) => storage(event.key)
      window.addEventListener("online", connection)
      window.addEventListener("offline", connection)
      window.addEventListener("storage", onStorage)
      document.addEventListener("visibilitychange", onVisible)
      return () => {
        window.removeEventListener("online", connection)
        window.removeEventListener("offline", connection)
        window.removeEventListener("storage", onStorage)
        document.removeEventListener("visibilitychange", onVisible)
      }
    },
  }
}

export function createOutbox<T, R = unknown>(
  options: OutboxOptions<T, R>,
  env: OutboxEnv = browserEnv(),
): Outbox<T, R> {
  const { storageKey, send, timeout = 20_000, onError } = options
  type Item = OutboxItem<T, R>
  const listeners = new Set<() => void>()
  let state: OutboxState<T, R> = EMPTY_OUTBOX
  let users = 0
  let stopListening = () => {}
  let running = false
  let failures = 0
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  /** Envoi en cours, interrompu par `clear`. */
  let current: AbortController | null = null

  function setState(patch: Partial<OutboxState<T, R>>) {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener())
  }

  /** Relu à chaque fois : un autre onglet a pu modifier la file. */
  function read(): Item[] {
    if (!state.saved) return state.items
    try {
      return parseItems<T, R>(env.storage().getItem(storageKey))
    } catch {
      return state.items
    }
  }

  function change(update: (items: Item[]) => Item[]) {
    const items = update(read())
    let saved = true
    try {
      if (items.length > 0) env.storage().setItem(storageKey, JSON.stringify(items))
      else env.storage().removeItem(storageKey)
    } catch {
      saved = false
    }
    setState({ items, saved })
  }

  function edit(id: string, patch: (item: Item) => Item) {
    change((items) => items.map((item) => (item.id === id ? patch(item) : item)))
  }

  function retryIn(ms: number) {
    clearTimeout(retryTimer)
    retryTimer = setTimeout(() => {
      retryTimer = undefined
      void flush()
    }, ms)
  }

  async function sendOne(item: Item, controller: AbortController) {
    const { signal } = controller
    const timer = setTimeout(
      () => controller.abort(new Error("Envoi trop long")),
      timeout,
    )
    try {
      // `send` peut ignorer `signal` : la file ne doit pas rester bloquée.
      return await Promise.race([
        send(item, signal),
        new Promise<never>((_, reject) => {
          signal.addEventListener("abort", () => reject(signal.reason))
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }

  async function drain() {
    for (;;) {
      const item = nextToSend(read())
      if (!item || !env.online()) return
      setState({ sending: true })
      const controller = new AbortController()
      current = controller
      let result: SendResult<R>
      try {
        result = await sendOne(item, controller)
      } catch (error) {
        if (current === controller) onError?.(error)
        result = { status: "retry" }
      }
      // File vidée entre-temps : cette réponse ne concerne plus personne.
      if (current !== controller) continue
      current = null

      if (result.status === "done") {
        change((items) => items.filter(({ id }) => id !== item.id))
      } else if (result.status === "rejected") {
        const { message } = result
        edit(item.id, (old) => ({ ...old, status: "rejected", message }))
      } else if (result.status === "conflict") {
        const { remote } = result
        edit(item.id, (old) => ({ ...old, status: "conflict", remote }))
      } else {
        failures += 1
        retryIn(Math.min(RETRY_MAX_MS, RETRY_MIN_MS * 2 ** (failures - 1)))
        return
      }
      failures = 0
    }
  }

  async function flush() {
    if (running || !env.online() || !nextToSend(read())) return
    clearTimeout(retryTimer)
    retryTimer = undefined
    running = true
    try {
      if (!(await env.lock(`aura-outbox:${storageKey}`, drain))) {
        retryIn(LOCKED_RETRY_MS)
      }
    } catch (error) {
      onError?.(error)
      retryIn(RETRY_MAX_MS)
    }
    running = false
    setState({ sending: false })
    // Ajout arrivé pendant que la file se terminait.
    if (retryTimer === undefined) void flush()
  }

  /** Reprise demandée par un évènement : sans attendre le prochain essai. */
  function resume() {
    failures = 0
    setState({ items: read(), online: env.online() })
    void flush()
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    start() {
      users += 1
      if (users === 1) {
        stopListening = env.listen({
          connection: resume,
          visible: resume,
          // `null` : tout le stockage a été vidé.
          storage: (key) => {
            if (key === storageKey || key === null) resume()
          },
        })
        resume()
      }
      let stopped = false
      return () => {
        if (stopped) return
        stopped = true
        users -= 1
        if (users > 0) return
        stopListening()
        clearTimeout(retryTimer)
        retryTimer = undefined
      }
    },
    add(payload, { key } = {}) {
      const id = createId()
      change((items) => [
        ...items,
        { id, payload, key, createdAt: Date.now(), status: "waiting" },
      ])
      void flush()
      return id
    },
    retry(id, payload) {
      edit(id, (item) => ({
        id: item.id,
        key: item.key,
        createdAt: item.createdAt,
        payload: payload === undefined ? item.payload : payload,
        status: "waiting",
      }))
      void flush()
    },
    discard(id) {
      change((items) => items.filter((item) => item.id !== id))
      void flush()
    },
    clear() {
      const controller = current
      current = null
      change(() => [])
      controller?.abort(new Error("File vidée"))
    },
  }
}
