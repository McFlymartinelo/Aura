import { useEffect } from "react"
import { holdWakeLock } from "./wakeLock"

/** Garde l'écran allumé tant que `active` est vrai, si le navigateur le permet. */
export function useWakeLock(active = true) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return
    return holdWakeLock(navigator.wakeLock, document)
  }, [active])
}
