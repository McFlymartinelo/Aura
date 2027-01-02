import type { CSSProperties } from "react"
import { Button } from "./Button"
import { cn } from "./cn"
import type { Undo } from "./useUndo"

export interface UndoBarProps {
  /** Ce que renvoie `useUndo`. */
  undo: Undo
  label?: string
  className?: string
}

/**
 * Propose d'annuler la dernière action. À placer juste au-dessus de
 * `BottomTabs` : la barre est dans le flux, elle ne recouvre rien.
 */
export function UndoBar({ undo, label = "Annuler", className }: UndoBarProps) {
  const { entry, held, delay } = undo
  return (
    // Toujours présent, sinon les lecteurs d'écran ratent la première annonce.
    <div className="aura-undo-slot" role="status">
      {entry ? (
        <div
          key={entry.id}
          className={cn("aura-undo", held && "aura-undo--held", className)}
          onPointerEnter={undo.hold}
          onPointerLeave={(event) => {
            if (!event.currentTarget.contains(document.activeElement)) undo.resume()
          }}
          onFocus={undo.hold}
          onBlur={undo.resume}
        >
          <span className="aura-undo__text">{entry.message}</span>
          <Button variant="soft" size="sm" onClick={undo.undo}>
            {label}
          </Button>
          {Number.isFinite(delay) ? (
            <span
              className="aura-undo__time"
              style={{ "--aura-undo-delay": `${delay}ms` } as CSSProperties}
              aria-hidden
            />
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
