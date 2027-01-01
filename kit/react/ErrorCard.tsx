import type { ReactNode } from "react"
import { Button } from "./Button"
import { Card } from "./Card"
import { EmptyState } from "./EmptyState"

export interface ErrorCardProps {
  title?: string
  /** Message pour l'utilisateur, sans détail technique. */
  message?: string
  icon?: ReactNode
  onRetry?: () => void
  retryLabel?: string
  className?: string
}

/** Remplace un contenu qui n'a pas pu être chargé. */
export function ErrorCard({
  title = "Rien ne s'affiche",
  message = "Une erreur est survenue. Réessaie dans un instant.",
  icon,
  onRetry,
  retryLabel = "Réessayer",
  className,
}: ErrorCardProps) {
  return (
    <Card role="alert" className={className}>
      <EmptyState
        icon={icon}
        title={title}
        description={message}
        action={
          onRetry ? (
            <Button variant="soft" onClick={onRetry}>
              {retryLabel}
            </Button>
          ) : null
        }
      />
    </Card>
  )
}
