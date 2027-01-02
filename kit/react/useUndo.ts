import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { createUndo, NO_UNDO } from "./undo"
import type { UndoOptions, UndoRequest, UndoState } from "./undo"

export interface Undo extends UndoState {
  delay: number
  /** À appeler juste après avoir retiré l'élément de l'écran. */
  show: (request: UndoRequest) => void
  undo: () => void
  hold: () => void
  resume: () => void
}

/**
 * Suppression annulable, à afficher avec `UndoBar`. L'action définitive part à
 * la fin du délai, à l'action suivante ou quand l'app passe en arrière-plan.
 */
export function useUndo({ delay = 7000, onError }: UndoOptions = {}): Undo {
  const onErrorRef = useRef(onError)
  useEffect(() => {
    onErrorRef.current = onError
  })
  const [store] = useState(() =>
    createUndo({ delay, onError: (error) => onErrorRef.current?.(error) }),
  )

  useEffect(() => {
    const onChange = () => {
      if (document.hidden) store.flushPending()
    }
    document.addEventListener("visibilitychange", onChange)
    return () => {
      document.removeEventListener("visibilitychange", onChange)
      void store.flush()
    }
  }, [store])

  const state = useSyncExternalStore(store.subscribe, store.getState, () => NO_UNDO)
  return {
    ...state,
    delay,
    show: store.show,
    undo: store.undo,
    hold: store.hold,
    resume: store.resume,
  }
}
