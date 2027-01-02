import type { ReactNode } from "react"
import { cn } from "./cn"
import { Sheet } from "./Sheet"
import { useElementWidth } from "./useElementWidth"

export interface SplitViewProps {
  /** La liste. */
  children: ReactNode
  /** L'élément choisi, `null` sinon. */
  detail: ReactNode | null
  detailTitle: string
  /** Ferme le détail sur téléphone. */
  onClose: () => void
  /** Affiché à droite tant que rien n'est choisi. */
  placeholder?: ReactNode
  /** Largeur disponible à partir de laquelle le détail passe à côté, en px. */
  minWidth?: number
  className?: string
}

/** Liste et détail côte à côte si la place le permet, détail en `Sheet` sinon. */
export function SplitView({
  children,
  detail,
  detailTitle,
  onClose,
  placeholder,
  minWidth = 680,
  className,
}: SplitViewProps) {
  const { ref, width } = useElementWidth<HTMLDivElement>()
  const wide = width >= minWidth
  return (
    <div ref={ref} className={cn("aura-split", wide && "aura-split--wide", className)}>
      <div className="aura-split__list">{children}</div>
      {wide ? (
        <section className="aura-split__detail" aria-label={detailTitle}>
          {detail ? (
            <>
              <h2 className="aura-h2">{detailTitle}</h2>
              {detail}
            </>
          ) : (
            placeholder
          )}
        </section>
      ) : null}
      {/* Largeur 0 : pas encore mesurée, le panneau apparaîtrait un instant. */}
      <Sheet open={width > 0 && !wide && detail != null} onClose={onClose} title={detailTitle}>
        {detail}
      </Sheet>
    </div>
  )
}
