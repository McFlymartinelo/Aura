/** Proposition d'installation du navigateur, gardée dès le chargement. Sans React. */

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>
}

export interface InstallState {
  event: BeforeInstallPromptEvent | null
  installed: boolean
}

export type InstallOutcome = "accepted" | "dismissed" | "unavailable"

export const NO_INSTALL: InstallState = { event: null, installed: false }

/**
 * Le navigateur n'envoie l'événement qu'une fois, souvent avant l'affichage de
 * la carte. Sans abonné, sa propre proposition n'est pas bloquée.
 */
export function createInstallStore(target: EventTarget) {
  let state = NO_INSTALL
  const listeners = new Set<() => void>()

  function set(next: InstallState) {
    state = next
    for (const listener of listeners) listener()
  }

  target.addEventListener("beforeinstallprompt", (event) => {
    if (listeners.size > 0) event.preventDefault()
    set({ ...state, event: event as BeforeInstallPromptEvent })
  })
  target.addEventListener("appinstalled", () => set({ event: null, installed: true }))

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    async install(): Promise<InstallOutcome> {
      const { event } = state
      if (!event) return "unavailable"
      await event.prompt()
      const choice = await event.userChoice
      // L'événement ne peut servir qu'une fois.
      if (state.event === event) set({ ...state, event: null })
      return choice.outcome
    },
  }
}
