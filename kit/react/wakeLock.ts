/**
 * Garde l'écran allumé jusqu'à l'appel de la fonction renvoyée. Le navigateur
 * relâche le verrou quand l'app est cachée : il est redemandé au retour.
 */
export function holdWakeLock(
  wakeLock: Pick<WakeLock, "request">,
  page: Pick<
    Document,
    "visibilityState" | "addEventListener" | "removeEventListener"
  >,
): () => void {
  let active = true
  let asking = false
  let lock: WakeLockSentinel | null = null

  async function ask() {
    if (!active || asking || lock || page.visibilityState !== "visible") return
    asking = true
    try {
      const next = await wakeLock.request("screen")
      if (active) {
        lock = next
        next.addEventListener("release", () => {
          if (lock === next) lock = null
        })
      } else {
        await next.release()
      }
    } catch {
      // Batterie faible ou refus : l'app marche quand même.
    }
    asking = false
  }

  const onVisibility = () => void ask()
  page.addEventListener("visibilitychange", onVisibility)
  void ask()

  return () => {
    active = false
    page.removeEventListener("visibilitychange", onVisibility)
    lock?.release().catch(() => {})
  }
}
