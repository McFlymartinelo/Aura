import { useEffect, useRef, useState } from "react"
import { Button } from "./Button"
import { cn } from "./cn"
import { CheckIcon, OfflineIcon, SyncIcon } from "./icons"
import type { Outbox, OutboxItem } from "./outbox"
import { useOutbox } from "./useOutbox"

const changes = (count: number) => `${count} ${count > 1 ? "changements" : "changement"}`

const DEFAULT_LABELS = {
  offline: "Hors connexion.",
  offlineIdle: "Tes changements seront gardés ici.",
  waiting: (count: number) => `${changes(count)} en attente`,
  sending: (count: number) => `Envoi de ${changes(count)}…`,
  blocked: (count: number) => `${changes(count)} à vérifier`,
  unsaved: "Mémoire pleine : garde l'app ouverte jusqu'à l'envoi.",
  done: "Tout est enregistré",
  review: "Vérifier",
}

export type SyncLabels = typeof DEFAULT_LABELS

export interface SyncBarProps<T, R> {
  outbox: Outbox<T, R>
  /** Ouvre le premier changement refusé ou en conflit. */
  onReview?: (item: OutboxItem<T, R>) => void
  labels?: Partial<SyncLabels>
  className?: string
}

const DONE_MS = 3000

/**
 * Dit ce qui n'est pas encore envoyé. Invisible quand il n'y a rien à dire. À
 * placer sous `AppBar`.
 */
export function SyncBar<T, R>({
  outbox,
  onReview,
  labels,
  className,
}: SyncBarProps<T, R>) {
  const text = { ...DEFAULT_LABELS, ...labels }
  const { items, sending, online, saved } = useOutbox(outbox)
  const blocked = items.filter((item) => item.status !== "waiting")
  const waiting = items.length - blocked.length

  const hadItems = useRef(false)
  const [done, setDone] = useState(false)
  useEffect(() => {
    const finished = hadItems.current && items.length === 0 && online
    hadItems.current = items.length > 0
    if (!finished) {
      if (items.length > 0 || !online) setDone(false)
      return
    }
    setDone(true)
    const timer = setTimeout(() => setDone(false), DONE_MS)
    return () => clearTimeout(timer)
  }, [items.length, online])

  const first = blocked[0]
  let content = null
  if (!saved && waiting > 0) {
    content = <><OfflineIcon size={18} /><span>{text.unsaved}</span></>
  } else if (!online) {
    content = (
      <>
        <OfflineIcon size={18} />
        <span>
          <strong>{text.offline}</strong>{" "}
          {waiting > 0 ? text.waiting(waiting) : text.offlineIdle}
        </span>
      </>
    )
  } else if (sending && waiting > 0) {
    content = <><SyncIcon size={18} /><span>{text.sending(waiting)}</span></>
  } else if (first) {
    content = (
      <>
        <SyncIcon size={18} />
        <span>{text.blocked(blocked.length)}</span>
        {onReview ? (
          <Button variant="outline" size="sm" onClick={() => onReview(first)}>
            {text.review}
          </Button>
        ) : null}
      </>
    )
  } else if (waiting > 0) {
    content = <><SyncIcon size={18} /><span>{text.waiting(waiting)}</span></>
  } else if (done) {
    content = <><CheckIcon size={18} /><span>{text.done}</span></>
  }

  const warn = !saved || (online && !sending && first !== undefined)
  return (
    <div role="status">
      {content ? (
        <div className={cn("aura-sync", warn && "aura-sync--warn", className)}>
          {content}
        </div>
      ) : null}
    </div>
  )
}
