type VisibilityPage = Pick<
  Document,
  "visibilityState" | "addEventListener" | "removeEventListener"
>

/**
 * Relance `run` après chaque tour terminé. En pause quand l'app est cachée,
 * avec un tour immédiat au retour. Un délai nul ou invalide : un seul tour.
 */
export function createPoller(
  run: () => unknown,
  getDelay: () => number,
  page: VisibilityPage,
) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let active = false
  let running = false

  const isHidden = () => page.visibilityState === "hidden"

  function schedule() {
    clearTimeout(timer)
    const delay = getDelay()
    if (!active || running || isHidden() || !(delay > 0)) return
    timer = setTimeout(tick, delay)
  }

  async function tick() {
    clearTimeout(timer)
    if (!active || running || isHidden()) return
    running = true
    try {
      await run()
    } catch {
      // Une erreur ponctuelle n'arrête pas la boucle ; `run` la signale.
    }
    running = false
    schedule()
  }

  function onVisibility() {
    if (isHidden()) clearTimeout(timer)
    else void tick()
  }

  return {
    start() {
      if (active) return
      active = true
      page.addEventListener("visibilitychange", onVisibility)
      void tick()
    },
    stop() {
      active = false
      clearTimeout(timer)
      page.removeEventListener("visibilitychange", onVisibility)
    },
    /** Reprend le compte avec le délai actuel. */
    retime: schedule,
  }
}
