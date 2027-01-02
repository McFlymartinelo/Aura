import { useState } from "react"
import type { KeyboardEvent, PointerEvent } from "react"
import { barPath, labelStep, linePath, niceScale } from "./chartMath"
import { cn } from "./cn"
import { useElementWidth } from "./useElementWidth"

export interface ChartPoint {
  /** Étiquette courte, sous le graphique. */
  label: string
  /** `null` : pas de donnée. */
  value: number | null
  /** Nom complet, affiché et annoncé à la sélection. */
  name?: string
}

export interface ChartProps {
  title: string
  data: ChartPoint[]
  /** Écrit une valeur avec son unité. */
  format?: (value: number) => string
  /** Écrit une graduation, sans unité de préférence. */
  formatTick?: (value: number) => string
  height?: number
  emptyLabel?: string
  tableLabel?: string
  className?: string
}

const number = (value: number) => value.toLocaleString("fr-FR")
const TOP = 8
const BOTTOM = 22

function Chart({
  kind,
  title,
  data,
  format = number,
  formatTick = number,
  height = 150,
  emptyLabel = "Aucune donnée",
  tableLabel = "Voir les chiffres",
  className,
}: ChartProps & { kind: "line" | "bar" }) {
  const { ref, width } = useElementWidth<HTMLDivElement>()
  const [picked, setPicked] = useState<number | null>(null)

  const values = data.map((point) => point.value)
  const known = values.filter((value) => value !== null)
  if (known.length === 0) {
    return (
      <div className={className}>
        <h3 className="aura-h3">{title}</h3>
        <p className="aura-small">{emptyLabel}</p>
      </div>
    )
  }

  const lastKnown = values.reduce<number>(
    (last, value, index) => (value === null ? last : index),
    0,
  )
  const at = picked !== null && picked < data.length ? picked : lastKnown
  const point = data[at]
  const text = (item?: ChartPoint) =>
    item?.value == null ? emptyLabel : format(item.value)

  const { min, max, ticks } = niceScale(known, kind === "bar")
  const left = Math.max(...ticks.map((tick) => formatTick(tick).length)) * 6.6 + 8
  const slot = Math.max(0, width - left) / data.length
  const x = (index: number) => left + slot * (index + 0.5)
  const y = (value: number) =>
    TOP + (1 - (value - min) / (max - min)) * (height - TOP - BOTTOM)
  const every = labelStep(data.map((item) => item.label), slot || 1)
  const barWidth = Math.max(2, Math.min(24, slot - Math.min(6, slot * 0.3)))

  const pick = (index: number) =>
    setPicked(Math.max(0, Math.min(data.length - 1, index)))

  function onPointer(event: PointerEvent<HTMLDivElement>) {
    if (slot === 0) return
    const box = event.currentTarget.getBoundingClientRect()
    pick(Math.floor((event.clientX - box.left - left) / slot))
  }

  function onKeyDown(event: KeyboardEvent) {
    const moves: Record<string, number> = {
      ArrowLeft: at - 1,
      ArrowDown: at - 1,
      ArrowRight: at + 1,
      ArrowUp: at + 1,
      Home: 0,
      End: data.length - 1,
    }
    const next = moves[event.key]
    if (next === undefined) return
    event.preventDefault()
    pick(next)
  }

  return (
    <div className={cn("aura-chart", className)}>
      <div className="aura-chart__head">
        <h3 className="aura-h3">{title}</h3>
        <p className="aura-num">
          <strong>{text(point)}</strong>{" "}
          <span className="aura-small">{point?.name ?? point?.label}</span>
        </p>
      </div>
      <div
        ref={ref}
        className="aura-chart__plot"
        style={{ height }}
        role="slider"
        tabIndex={0}
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={data.length - 1}
        aria-valuenow={at}
        aria-valuetext={`${point?.name ?? point?.label} : ${text(point)}`}
        onPointerDown={onPointer}
        onPointerMove={onPointer}
        onKeyDown={onKeyDown}
      >
        {width > 0 ? (
          <svg width={width} height={height} aria-hidden>
            {ticks.map((tick) => (
              <g key={tick}>
                <path className="aura-chart__grid" d={`M${left} ${y(tick)}H${width}`} />
                <text x={left - 7} y={y(tick) + 4} textAnchor="end">
                  {formatTick(tick)}
                </text>
              </g>
            ))}
            {data.map((item, index) =>
              // Compté depuis la fin : la période la plus récente reste nommée.
              (data.length - 1 - index) % every === 0 ? (
                <text key={index} x={x(index)} y={height - 3} textAnchor="middle">
                  {item.label}
                </text>
              ) : null,
            )}
            {kind === "bar" ? (
              values.map((value, index) =>
                value === null ? null : (
                  <path
                    key={index}
                    className={cn(
                      "aura-chart__bar",
                      index === at && "aura-chart__bar--on",
                    )}
                    d={barPath(x(index), barWidth, y(0), y(value))}
                  />
                ),
              )
            ) : (
              <>
                <path
                  className="aura-chart__cursor"
                  d={`M${x(at)} ${TOP}V${height - BOTTOM}`}
                />
                <path className="aura-chart__line" d={linePath(values, x, y)} />
                {/* Une valeur isolée entre deux absences n'a pas de ligne. */}
                {values.map((value, index) =>
                  value !== null &&
                  index !== at &&
                  (values[index - 1] ?? null) === null &&
                  (values[index + 1] ?? null) === null ? (
                    <circle key={index} className="aura-chart__dot" cx={x(index)} cy={y(value)} r={4} />
                  ) : null,
                )}
                {point?.value != null ? (
                  <circle className="aura-chart__dot" cx={x(at)} cy={y(point.value)} r={5} />
                ) : null}
              </>
            )}
          </svg>
        ) : null}
      </div>
      <details className="aura-chart__details">
        <summary>{tableLabel}</summary>
        <table className="aura-table">
          <caption className="aura-sr-only">{title}</caption>
          <tbody>
            {data.map((item, index) => (
              <tr key={index}>
                <th scope="row">{item.name ?? item.label}</th>
                <td className="aura-table__num">{text(item)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}

/** Évolution dans le temps. L'échelle s'adapte et ne part pas forcément de zéro. */
export function LineChart(props: ChartProps) {
  return <Chart kind="line" {...props} />
}

/** Quantités à comparer. Les barres partent toujours de zéro. */
export function BarChart(props: ChartProps) {
  return <Chart kind="bar" {...props} />
}
