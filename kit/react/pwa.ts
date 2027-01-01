import { useEffect, useState, useSyncExternalStore } from "react"
import { createInstallStore, NO_INSTALL } from "./installPrompt"
import type { InstallOutcome, InstallState } from "./installPrompt"

export type { BeforeInstallPromptEvent } from "./installPrompt"

const installStore =
  typeof window === "undefined" ? null : createInstallStore(window)

/** Vrai si l'app tourne déjà en mode installé (standalone). */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean })
    .standalone
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    iosStandalone === true
  )
}

export interface PwaInstallState {
  canInstall: boolean
  installed: boolean
  install: () => Promise<InstallOutcome>
}

function subscribeInstall(listener: () => void) {
  return installStore?.subscribe(listener) ?? (() => {})
}

function getInstallState(): InstallState {
  return installStore?.getState() ?? NO_INSTALL
}

/**
 * Installation déclenchable depuis l'UI (Chrome/Edge/Android). L'événement est
 * gardé dès le chargement d'Aura, même si la carte s'affiche plus tard. Sur iOS,
 * l'utilisateur doit passer par Partager → « Sur l'écran d'accueil » : afficher
 * un guide.
 */
export function usePwaInstall(): PwaInstallState {
  const { event, installed: justInstalled } = useSyncExternalStore(
    subscribeInstall,
    getInstallState,
    () => NO_INSTALL,
  )
  const [standalone] = useState(isStandalone)
  const installed = standalone || justInstalled

  return {
    canInstall: event != null && !installed,
    installed,
    install: async () => installStore?.install() ?? "unavailable",
  }
}

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(
    () => typeof navigator === "undefined" || navigator.onLine,
  )

  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener("online", onOnline)
    window.addEventListener("offline", onOffline)
    return () => {
      window.removeEventListener("online", onOnline)
      window.removeEventListener("offline", onOffline)
    }
  }, [])

  return online
}

type BadgeNavigator = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>
  clearAppBadge?: () => Promise<void>
}

/** Badge sur l'icône de l'app installée (Android/desktop compatibles). */
export function useAppBadge(count?: number): void {
  useEffect(() => {
    if (typeof navigator === "undefined") return
    const nav = navigator as BadgeNavigator
    if (count == null) {
      void nav.clearAppBadge?.()
      return
    }
    void nav.setAppBadge?.(count)
  }, [count])
}

export interface RegisterServiceWorkerOptions {
  /** Portée du service worker. Défaut : `/`. */
  scope?: string
  /** Recharge la page quand une nouvelle version prend le contrôle. Défaut : true. */
  autoReload?: boolean
  /** Force la vérification de mise à jour au démarrage. Défaut : true. */
  checkUpdate?: boolean
}

/**
 * Enregistre un service worker, avec un chemin configurable.
 *
 * Par défaut : `updateViaCache: "none"` (le navigateur ne sert pas l'ancien
 * `sw.js` depuis le cache HTTP), vérification de mise à jour au démarrage, et
 * rechargement unique quand une nouvelle version prend le contrôle. Sur iOS
 * (PWA installée), c'est ce qui fait arriver un déploiement sans que
 * l'utilisateur vide le cache à la main.
 *
 * À appeler une seule fois par page (le listener `controllerchange` est
 * ajouté à chaque appel).
 */
export async function registerServiceWorker(
  url = "/sw.js",
  options: RegisterServiceWorkerOptions = {},
): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null
  }

  const { scope = "/", autoReload = true, checkUpdate = true } = options

  if (autoReload) {
    const hadController = Boolean(navigator.serviceWorker.controller)
    let reloading = false
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      // Premier installation : `clients.claim()` déclenche aussi l'événement,
      // il ne faut pas recharger. Sur une mise à jour, on recharge une fois.
      if (!hadController || reloading) return
      reloading = true
      window.location.reload()
    })
  }

  try {
    const registration = await navigator.serviceWorker.register(url, {
      scope,
      updateViaCache: "none",
    })
    if (checkUpdate) registration.update().catch(() => {})
    return registration
  } catch (error) {
    console.error("Service worker : enregistrement impossible", error)
    return null
  }
}
