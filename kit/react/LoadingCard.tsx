import { Card } from "./Card"
import { Skeleton } from "./Skeleton"

export interface LoadingCardProps {
  /** Annoncé aux lecteurs d'écran. */
  label?: string
  lines?: number
  className?: string
}

export function LoadingCard({
  label = "Chargement",
  lines = 3,
  className,
}: LoadingCardProps) {
  return (
    <Card role="status" aria-label={label} className={className}>
      <Skeleton lines={lines} height={18} />
    </Card>
  )
}
