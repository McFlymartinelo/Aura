import { useEffect, useRef } from "react"
import { createPoller } from "./polling"

export interface PollingOptions {
  enabled?: boolean
}

/**
 * Appelle `run` tout de suite, puis `delay` ms après la fin de chaque tour.
 * En pause quand l'app est cachée. `run` gère ses propres erreurs : un échec
 * n'arrête pas la boucle.
 */
export function usePolling(
  run: () => unknown,
  delay: number,
  { enabled = true }: PollingOptions = {},
) {
  const latest = useRef({ run, delay })
  const poller = useRef<ReturnType<typeof createPoller> | null>(null)

  useEffect(() => {
    latest.current = { run, delay }
  })

  useEffect(() => {
    if (!enabled) return
    const current = createPoller(
      () => latest.current.run(),
      () => latest.current.delay,
      document,
    )
    poller.current = current
    current.start()
    return () => {
      current.stop()
      poller.current = null
    }
  }, [enabled])

  useEffect(() => {
    poller.current?.retime()
  }, [delay])
}
