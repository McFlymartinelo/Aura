import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { createUpdateWatcher, IDLE_STATE } from "./updates"
import type { UpdateOptions, UpdateState } from "./updates"

export interface AppUpdate extends UpdateState {
  reload: () => Promise<void>
  dismiss: () => void
}

/**
 * État des mises à jour, pour un affichage sur mesure. À utiliser une seule
 * fois par page ; `AppUpdateBar` s'en sert déjà. Seul `beforeReload` peut
 * changer d'un rendu à l'autre, les autres options sont lues au montage.
 */
export function useAppUpdate(options: UpdateOptions = {}): AppUpdate {
  const beforeReload = useRef(options.beforeReload)
  useEffect(() => {
    beforeReload.current = options.beforeReload
  })

  const [watcher] = useState(() =>
    createUpdateWatcher({
      ...options,
      beforeReload: () => beforeReload.current?.(),
    }),
  )
  useEffect(() => watcher.start(), [watcher])

  const state = useSyncExternalStore(
    watcher.subscribe,
    watcher.getState,
    () => IDLE_STATE,
  )
  return { ...state, reload: watcher.reload, dismiss: watcher.dismiss }
}
