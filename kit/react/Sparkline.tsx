import { cn } from "./cn"

export interface SparklineProps {
  values: number[]
  width?: number
  height?: number
  className?: string
}

/**
 * Tendance en miniature, à côté d'un chiffre (`trailing` d'un `ListRow`).
 * Décorative : la valeur doit être écrite à côté.
 */
export function Sparkline({
  values,
  width = 84,
  height = 28,
  className,
}: SparklineProps) {
  if (values.length === 0) return null
  const low = Math.min(...values)
  const span = Math.max(...values) - low
  const points = values.map((value, index) => ({
    x: 5 + (index * (width - 10)) / Math.max(1, values.length - 1),
    y: span === 0 ? height / 2 : height - 5 - ((value - low) / span) * (height - 10),
  }))
  const last = points.at(-1)
  return (
    <svg className={cn("aura-spark", className)} width={width} height={height} aria-hidden>
      <path
        className="aura-chart__line"
        d={`M${points.map(({ x, y }) => `${x} ${y}`).join("L")}`}
      />
      {last ? <circle className="aura-chart__dot" cx={last.x} cy={last.y} r={4} /> : null}
    </svg>
  )
}
