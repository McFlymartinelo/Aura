import { useEffect, useSyncExternalStore } from "react"
import { EMPTY_OUTBOX } from "./outbox"
import type { Outbox, OutboxState } from "./outbox"

/**
 * Lance la file d'envoi et suit son état. Créer la file une seule fois, hors du
 * rendu, avec `createOutbox` ; plusieurs composants peuvent la suivre.
 */
export function useOutbox<T, R>(outbox: Outbox<T, R>): OutboxState<T, R> {
  useEffect(() => outbox.start(), [outbox])
  return useSyncExternalStore(
    outbox.subscribe,
    outbox.getState,
    () => EMPTY_OUTBOX,
  )
}
