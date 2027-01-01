import { useSyncExternalStore } from "react"
import { deviceFor } from "./device"
import type { Device } from "./device"

function subscribe(listener: () => void) {
  window.addEventListener("resize", listener)
  return () => window.removeEventListener("resize", listener)
}

/** Place disponible : téléphone, tablette ou ordinateur. `phone` côté serveur. */
export function useDevice(): Device {
  return useSyncExternalStore(
    subscribe,
    () => deviceFor(window.innerWidth, window.innerHeight),
    () => "phone",
  )
}
