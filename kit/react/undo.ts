/** Une seule action annulable à la fois, sans React ni DOM. */
export interface UndoRequest {
  message: string
  /** Remet l'état d'avant. */
  undo: () => void
  /**
   * Action définitive (appel au serveur), lancée quand l'annulation n'est plus
   * possible. Si elle échoue, `undo` est appelé : l'écran ne ment pas.
   */
  commit?: () => void | Promise<void>
}

export interface UndoState {
  entry: { id: number; message: string } | null
  /** Le délai est suspendu (barre survolée ou ciblée). */
  held: boolean
}

export interface UndoOptions {
  /** Temps laissé pour annuler, en ms. `Infinity` : jusqu'à l'action suivante. */
  delay?: number
  /** Reçoit l'erreur levée par `commit`, pour prévenir l'utilisateur. */
  onError?: (error: unknown) => void
}

export const NO_UNDO: UndoState = { entry: null, held: false }

export function createUndo({ delay = 7000, onError }: UndoOptions = {}) {
  const listeners = new Set<() => void>()
  let state = NO_UNDO
  let request: UndoRequest | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let count = 0

  function setState(next: UndoState) {
    state = next
    listeners.forEach((listener) => listener())
  }

  function take(): UndoRequest | null {
    clearTimeout(timer)
    const current = request
    request = null
    if (state.entry) setState(NO_UNDO)
    return current
  }

  /** Rend l'action définitive tout de suite. */
  async function flush() {
    const current = take()
    try {
      await current?.commit?.()
    } catch (error) {
      current?.undo()
      onError?.(error)
    }
  }

  function run() {
    clearTimeout(timer)
    if (Number.isFinite(delay)) timer = setTimeout(() => void flush(), delay)
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    show(next: UndoRequest) {
      void flush()
      request = next
      count += 1
      setState({ entry: { id: count, message: next.message }, held: false })
      run()
    },
    undo() {
      take()?.undo()
    },
    hold() {
      if (!request || state.held) return
      clearTimeout(timer)
      setState({ ...state, held: true })
    },
    /** Le délai repart de zéro. */
    resume() {
      if (!request || !state.held) return
      setState({ ...state, held: false })
      run()
    },
    flush,
    /** L'app passe en arrière-plan : elle peut être fermée sans prévenir. */
    flushPending() {
      if (request?.commit) void flush()
    },
  }
}
