import type { ReactNode } from "react"
import { cn } from "./cn"

/** Erreur d'une action, à placer près du bouton qui l'a lancée. */
export function ActionError({
  children,
  className,
}: {
  children?: ReactNode
  className?: string
}) {
  if (!children) return null
  return (
    <p className={cn("aura-error-text", className)} role="alert">
      {children}
    </p>
  )
}
