import { useEffect, useRef, type ReactNode } from "react"
import { cn } from "./cn"
import { IconButton } from "./IconButton"
import { ChevronLeftIcon } from "./icons"

export interface PageProps {
  title: ReactNode
  eyebrow?: ReactNode
  /** Affiche le bouton de retour. */
  onBack?: () => void
  backLabel?: string
  action?: ReactNode
  /** Pour un écran qui change de sujet sur place : le titre reprend le focus. */
  focusKey?: string | number
  /** Titre de l'onglet du navigateur. */
  documentTitle?: string
  className?: string
  children?: ReactNode
}

/** Le tout premier écran ne prend pas le focus : rien n'a encore changé. */
let isFirstPage = true

/**
 * Titre et contenu d'un écran, à placer dans `Screen`. Le titre reçoit le focus
 * à chaque changement d'écran, pour le clavier et les lecteurs d'écran.
 */
export function Page({
  title,
  eyebrow,
  onBack,
  backLabel = "Retour",
  action,
  focusKey,
  documentTitle,
  className,
  children,
}: PageProps) {
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (isFirstPage) {
      const timer = setTimeout(() => {
        isFirstPage = false
      }, 0)
      return () => clearTimeout(timer)
    }
    heading.current?.focus()
  }, [focusKey])

  useEffect(() => {
    if (documentTitle) document.title = documentTitle
  }, [documentTitle])

  return (
    <div className={cn("aura-content aura-page", className)}>
      <header className="aura-page__head">
        {onBack ? (
          <IconButton label={backLabel} onClick={onBack}>
            <ChevronLeftIcon />
          </IconButton>
        ) : null}
        <div className="aura-page__titles">
          {eyebrow ? <p className="aura-eyebrow">{eyebrow}</p> : null}
          <h1 ref={heading} tabIndex={-1} className="aura-h1">
            {title}
          </h1>
        </div>
        {action}
      </header>
      {children}
    </div>
  )
}
