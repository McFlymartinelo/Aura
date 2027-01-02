import { useEffect, useLayoutEffect, useState } from "react"

// `useLayoutEffect` avertit pendant le rendu serveur avec React 18.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect

/**
 * Largeur d'un élément, suivie en continu. 0 avant la première mesure. Mesurer
 * l'élément plutôt que l'écran marche aussi dans un cadre étroit ou un `Sheet`.
 */
export function useElementWidth<T extends HTMLElement>() {
  const [node, ref] = useState<T | null>(null)
  const [width, setWidth] = useState(0)

  useBeforePaint(() => {
    if (!node) return
    const measure = () => setWidth(node.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [node])

  return { ref, width }
}
