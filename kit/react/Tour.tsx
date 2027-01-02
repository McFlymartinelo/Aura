import { useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import type { KeyboardEvent } from "react"
import { createPortal } from "react-dom"
import { Button } from "./Button"
import { placeTourCard } from "./tourPlace"
import type { Box } from "./tourPlace"
import { BACK_LEVEL, useBackLayer } from "./useBackLayer"

export interface TourStep {
  /** Sélecteur CSS de la zone montrée, par exemple `[data-tour="add"]`. */
  target: string
  title: string
  text: string
}

export interface TourProps {
  open: boolean
  /** Terminée ou passée : dans les deux cas, ne plus la rouvrir seule. */
  onClose: () => void
  /** Trois étapes au plus. Une étape dont la zone est absente est sautée. */
  steps: TourStep[]
  labels?: Partial<typeof DEFAULT_LABELS>
}

const DEFAULT_LABELS = {
  skip: "Passer",
  next: "Suivant",
  done: "Terminer",
  progress: (step: number, total: number) => `${step} sur ${total}`,
}

const MARGIN = 4

/** Visite guidée sur le vrai écran. À ouvrir avec `useTour`. */
export function Tour(props: TourProps) {
  // Monté à l'ouverture : la visite repart toujours de la première étape.
  if (!props.open || typeof document === "undefined") return null
  return createPortal(<OpenTour {...props} />, document.body)
}

function OpenTour({ onClose, steps, labels }: TourProps) {
  const text = { ...DEFAULT_LABELS, ...labels }
  const [visible] = useState(() =>
    steps.filter((step) => document.querySelector(step.target)),
  )
  const [index, setIndex] = useState(0)
  const [hole, setHole] = useState<(Box & { borderRadius: string }) | null>(null)
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const textId = useId()
  const step = visible[index]
  const last = index === visible.length - 1

  useBackLayer(step !== undefined, onClose, BACK_LEVEL.overlay)

  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  useEffect(() => {
    if (visible.length === 0) onCloseRef.current()
  }, [visible])

  // Lu avant que la bulle ne prenne le focus.
  const [before] = useState(() => document.activeElement)
  useEffect(
    () => () => {
      if (before instanceof HTMLElement) before.focus({ preventScroll: true })
    },
    [before],
  )

  useLayoutEffect(() => {
    if (!step) return
    const target = document.querySelector(step.target)
    target?.scrollIntoView({ block: "center", behavior: "instant" })
    card.current?.focus({ preventScroll: true })

    function measure() {
      if (!target || !card.current) return
      const box = target.getBoundingClientRect()
      const zone = {
        top: box.top - MARGIN,
        left: box.left - MARGIN,
        width: box.width + MARGIN * 2,
        height: box.height + MARGIN * 2,
      }
      setHole({ ...zone, borderRadius: getComputedStyle(target).borderRadius })
      setPlace(
        placeTourCard(
          zone,
          { width: card.current.offsetWidth, height: card.current.offsetHeight },
          { width: window.innerWidth, height: window.innerHeight },
        ),
      )
    }
    measure()
    window.addEventListener("resize", measure)
    // `scroll` ne remonte pas : la zone peut être dans un `Screen` qui défile.
    window.addEventListener("scroll", measure, true)
    return () => {
      window.removeEventListener("resize", measure)
      window.removeEventListener("scroll", measure, true)
    }
  }, [step])

  if (!step) return null

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault()
      onClose()
    }
    if (event.key !== "Tab") return
    const buttons = Array.from(event.currentTarget.querySelectorAll("button"))
    const at = buttons.findIndex((button) => button === document.activeElement)
    const next = at === -1 && event.shiftKey ? buttons.length - 1 : at + (event.shiftKey ? -1 : 1)
    event.preventDefault()
    buttons[(next + buttons.length) % buttons.length]?.focus()
  }

  return (
    <div className="aura-tour" onKeyDown={onKeyDown}>
      <div className="aura-tour__hole" style={hole ?? undefined} />
      <div
        ref={card}
        className="aura-tour__card"
        // Pas `visibility` : un élément masqué ne peut pas recevoir le focus.
        style={place ?? { opacity: 0 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        tabIndex={-1}
      >
        <h2 id={titleId} className="aura-h3">{step.title}</h2>
        <p id={textId} className="aura-body">{step.text}</p>
        <div className="aura-tour__foot">
          <span className="aura-small">{text.progress(index + 1, visible.length)}</span>
          {last ? null : (
            <Button variant="ghost" size="sm" onClick={onClose}>{text.skip}</Button>
          )}
          <Button size="sm" onClick={() => (last ? onClose() : setIndex(index + 1))}>
            {last ? text.done : text.next}
          </Button>
        </div>
      </div>
    </div>
  )
}
