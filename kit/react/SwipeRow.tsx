import { useEffect, useRef, useState } from "react"
import type { PointerEvent, ReactNode } from "react"
import { Button } from "./Button"
import { cn } from "./cn"
import { IconButton } from "./IconButton"
import { MoreIcon } from "./icons"
import { Sheet } from "./Sheet"
import { swipeOffset, swipeRest } from "./swipe"

export interface SwipeAction {
  id: string
  label: string
  onSelect: () => void
  danger?: boolean
}

export interface SwipeRowProps {
  /** Nom de la ligne, annoncé par le bouton « … » et titre de son menu. */
  label: string
  /** Deux actions courtes de préférence, la plus risquée en dernier. */
  actions: SwipeAction[]
  /** Le contenu, en général un `ListRow`. */
  children: ReactNode
  menuLabel?: (label: string) => string
  className?: string
}

const DRAG_START_PX = 8

/**
 * Ligne qui se glisse vers la gauche pour montrer ses actions. Le bouton « … »
 * donne les mêmes : un geste caché ne doit jamais être le seul chemin.
 */
export function SwipeRow({
  label,
  actions,
  children,
  menuLabel = (name) => `Actions pour ${name}`,
  className,
}: SwipeRowProps) {
  const root = useRef<HTMLDivElement>(null)
  const buttons = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null)
  // Un glissement se termine par un clic, qui ouvrirait la ligne.
  const swallowClick = useRef(false)
  const [offset, setOffset] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [menu, setMenu] = useState(false)
  const opened = offset !== 0 && !dragging

  useEffect(() => {
    if (!opened) return
    const onDown = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOffset(0)
    }
    document.addEventListener("pointerdown", onDown)
    return () => document.removeEventListener("pointerdown", onDown)
  }, [opened])

  const width = () => buttons.current?.offsetWidth ?? 0

  function onPointerDown(event: PointerEvent) {
    swallowClick.current = false
    if (!event.isPrimary || event.button !== 0) return
    drag.current = { x: event.clientX, from: offset, moved: false }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current || !event.isPrimary) return
    const delta = event.clientX - current.x
    if (!current.moved) {
      if (Math.abs(delta) < DRAG_START_PX) return
      current.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
      setDragging(true)
    }
    setOffset(swipeOffset(current.from, delta, width()))
  }

  function onPointerEnd(event: PointerEvent) {
    const current = drag.current
    if (!current || !event.isPrimary) return
    drag.current = null
    if (current.moved) {
      swallowClick.current = event.type === "pointerup"
      setDragging(false)
      setOffset(
        event.type === "pointercancel"
          ? current.from
          : swipeRest(
              swipeOffset(current.from, event.clientX - current.x, width()),
              current.from,
              width(),
            ),
      )
    } else if (current.from !== 0) {
      // Un simple appui sur une ligne ouverte la referme.
      swallowClick.current = true
      setOffset(0)
    }
  }

  function select(action: SwipeAction) {
    setOffset(0)
    setMenu(false)
    action.onSelect()
  }

  return (
    <div ref={root} className={cn("aura-swipe", offset !== 0 && "aura-swipe--open", className)}>
      {/* Masqué aux lecteurs d'écran et au clavier : voir le bouton « … ». */}
      <div ref={buttons} className="aura-swipe__actions" aria-hidden>
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            tabIndex={-1}
            className={cn(action.danger && "aura-swipe__danger")}
            onClick={() => select(action)}
          >
            {action.label}
          </button>
        ))}
      </div>
      <div
        className={cn("aura-swipe__front", dragging && "aura-swipe__front--dragging")}
        style={offset === 0 ? undefined : { transform: `translateX(${offset}px)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onDragStart={(event) => event.preventDefault()}
        onClickCapture={(event) => {
          if (!swallowClick.current) return
          swallowClick.current = false
          event.preventDefault()
          event.stopPropagation()
        }}
      >
        {children}
        <IconButton label={menuLabel(label)} onClick={() => setMenu(true)}>
          <MoreIcon />
        </IconButton>
      </div>
      <Sheet open={menu} onClose={() => setMenu(false)} title={label}>
        <div className="aura-stack">
          {actions.map((action) => (
            <Button
              key={action.id}
              variant="outline"
              block
              className={cn(action.danger && "aura-text-danger")}
              onClick={() => select(action)}
            >
              {action.label}
            </Button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
