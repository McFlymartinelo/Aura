import { useEffect, useState } from "react"

/**
 * Ouvre une visite une seule fois par appareil. `storageKey` change quand la
 * visite change ; `ready` retarde l'ouverture tant que l'écran se charge.
 */
export function useTour(storageKey: string, ready = true) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!ready) return
    try {
      if (window.localStorage.getItem(storageKey) === null) setOpen(true)
    } catch {
      // Stockage interdit : la visite reviendrait à chaque ouverture.
    }
  }, [storageKey, ready])

  return {
    open,
    /** Revoir la visite, depuis les réglages par exemple. */
    start: () => setOpen(true),
    finish() {
      setOpen(false)
      try {
        window.localStorage.setItem(storageKey, "1")
      } catch {
        // Sans stockage, elle ne s'ouvre de toute façon pas seule.
      }
    },
  }
}
