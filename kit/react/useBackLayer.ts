import { useEffect, useRef } from "react"
import { createBackStack } from "./backStack"
import type { BackStack } from "./backStack"

/** Ordre de superposition, du fond vers le dessus. */
export const BACK_LEVEL = {
  tab: 0,
  view: 1,
  detail: 2,
  sheet: 3,
  overlay: 4,
} as const

const DEPTH_KEY = "auraDepth"
const TRAVEL_TIMEOUT_MS = 1000

let shared: BackStack | null = null

/** Une seule pile par page, créée côté navigateur au premier besoin. */
function getStack(): BackStack {
  if (shared) return shared
  const stack = createBackStack({
    depth: () => Number(window.history.state?.[DEPTH_KEY]) || 0,
    // L'état posé par un routeur (Next, React Router…) est conservé.
    push: (depth) =>
      window.history.pushState({ ...window.history.state, [DEPTH_KEY]: depth }, ""),
    go: (delta) => window.history.go(delta),
    // Laisse React ouvrir ou fermer les écrans avant de comparer.
    defer: (task) => {
      window.setTimeout(task, 0)
    },
    later: (task) => {
      window.setTimeout(task, TRAVEL_TIMEOUT_MS)
    },
  })
  window.addEventListener("popstate", stack.onPop)
  // Après un rechargement, l'historique peut contenir des étapes périmées.
  stack.schedule()
  shared = stack
  return stack
}

/**
 * Tant que `active` est vrai, le geste ou bouton Retour appelle `onBack` au
 * lieu de quitter l'écran. `Sheet` s'en sert déjà.
 */
export function useBackLayer(
  active: boolean,
  onBack: () => void,
  level: number = BACK_LEVEL.view,
) {
  const onBackRef = useRef(onBack)
  useEffect(() => {
    onBackRef.current = onBack
  })

  useEffect(() => {
    const stack = getStack()
    if (!active) return
    return stack.open({ level, close: () => onBackRef.current() })
  }, [active, level])
}
