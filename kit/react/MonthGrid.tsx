import { useEffect, useRef, useState } from "react"
import type { KeyboardEvent } from "react"
import { cn } from "./cn"
import { IconButton } from "./IconButton"
import { ChevronLeftIcon, ChevronRightIcon } from "./icons"
import {
  addDays,
  addMonths,
  dayLevel,
  formatDay,
  localDay,
  monthDays,
  monthOf,
  pickRange,
  shiftMonth,
} from "./month"
import type { DayRange } from "./month"

interface CommonProps {
  /** Premier mois affiché (« 2026-12 »). Défaut : celui de la sélection. */
  initialMonth?: string
  onMonthChange?: (month: string) => void
  /** Bornes comprises, au format « 2026-12-31 ». */
  min?: string
  max?: string
  /**
   * Valeur par jour, annoncée et visible : plus elle est haute, plus la case est
   * foncée. Pas de couleur en mode `range`.
   */
  values?: Record<string, number>
  /** Deux seuils croissants, qui donnent trois intensités. */
  thresholds?: [number, number]
  /** Texte des trois intensités, affiché sous la grille. */
  legend?: [string, string, string]
  formatValue?: (value: number) => string
  locale?: string
  previousLabel?: string
  nextLabel?: string
  className?: string
}

export interface MonthGridDayProps extends CommonProps {
  mode?: "day"
  value: string | null
  onChange: (day: string) => void
}

export interface MonthGridRangeProps extends CommonProps {
  mode: "range"
  value: DayRange | null
  /** `to` vaut `null` tant que le dernier jour n'est pas choisi. */
  onChange: (range: DayRange) => void
}

export type MonthGridProps = MonthGridDayProps | MonthGridRangeProps

// Le 1er janvier 2024 est un lundi.
const WEEK = Array.from({ length: 7 }, (_, index) => `2024-01-0${index + 1}`)

/** Un mois : choisir un jour ou une période, et voir les jours chargés. */
export function MonthGrid(props: MonthGridProps) {
  const {
    initialMonth,
    onMonthChange,
    min,
    max,
    values,
    thresholds = [1, 1],
    legend,
    formatValue = String,
    locale = "fr-FR",
    previousLabel = "Mois précédent",
    nextLabel = "Mois suivant",
    className,
  } = props
  const today = localDay()
  const selected = props.mode === "range" ? (props.value?.from ?? null) : props.value
  const [month, setMonth] = useState(initialMonth ?? monthOf(selected ?? today))
  /** Jour qui reçoit le focus avec les flèches. */
  const [cursor, setCursor] = useState<string | null>(null)
  const moveFocus = useRef(false)
  const grid = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
  }, [cursor, month])

  const ranged = props.mode === "range"
  const range = ranged ? props.value : null
  const { lead, days } = monthDays(month)
  const allowed = (day: string) => (!min || day >= min) && (!max || day <= max)
  const tabStop =
    [cursor, selected, today].find((day) => day && monthOf(day) === month && allowed(day)) ??
    days.find(allowed)

  function show(next: string) {
    if (next === month) return
    setMonth(next)
    onMonthChange?.(next)
  }

  function choose(day: string) {
    setCursor(day)
    if (props.mode === "range") props.onChange(pickRange(props.value, day))
    else props.onChange(day)
  }

  function onKeyDown(event: KeyboardEvent, day: string) {
    const week = (lead + Number(day.slice(8)) - 1) % 7
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDays(day, -1),
      ArrowRight: () => addDays(day, 1),
      ArrowUp: () => addDays(day, -7),
      ArrowDown: () => addDays(day, 7),
      Home: () => addDays(day, -week),
      End: () => addDays(day, 6 - week),
      PageUp: () => shiftMonth(day, -1),
      PageDown: () => shiftMonth(day, 1),
    }
    let next = moves[event.key]?.()
    if (!next) return
    event.preventDefault()
    if (min && next < min) next = min
    if (max && next > max) next = max
    if (next === day) return
    moveFocus.current = true
    setCursor(next)
    show(monthOf(next))
  }

  const title = formatDay(`${month}-01`, locale, { month: "long", year: "numeric" })
  const previous = addMonths(month, -1)
  const next = addMonths(month, 1)

  return (
    <div className={className}>
      <div className="aura-month__head">
        <IconButton
          label={previousLabel}
          disabled={min !== undefined && previous < monthOf(min)}
          onClick={() => show(previous)}
        >
          <ChevronLeftIcon />
        </IconButton>
        <h3 className="aura-h3" aria-live="polite">{title}</h3>
        <IconButton
          label={nextLabel}
          disabled={max !== undefined && next > monthOf(max)}
          onClick={() => show(next)}
        >
          <ChevronRightIcon />
        </IconButton>
      </div>
      <div ref={grid} className="aura-month" role="group" aria-label={title}>
        {WEEK.map((day) => (
          <span key={day} className="aura-month__name" aria-hidden>
            {formatDay(day, locale, { weekday: "short" }).replace(".", "")}
          </span>
        ))}
        {days.map((day, index) => {
          const value = values?.[day]
          const level = dayLevel(value, thresholds)
          const edge = range !== null && (day === range.from || day === range.to)
          const inside =
            range !== null && range.to !== null && day > range.from && day < range.to
          const on = ranged ? edge || inside : day === selected
          return (
            <button
              key={day}
              type="button"
              disabled={!allowed(day)}
              tabIndex={day === tabStop ? 0 : -1}
              aria-pressed={on}
              aria-current={day === today ? "date" : undefined}
              aria-label={`${formatDay(day, locale)}${level > 0 && value !== undefined ? `, ${formatValue(value)}` : ""}`}
              className={cn(
                "aura-day",
                // Une case foncée se confondrait avec les bornes d'une période.
                !ranged && level > 0 && `aura-day--${level}`,
                edge && "aura-day--edge",
                inside && "aura-day--in",
              )}
              style={index === 0 ? { gridColumnStart: lead + 1 } : undefined}
              onClick={() => choose(day)}
              onKeyDown={(event) => onKeyDown(event, day)}
            >
              {index + 1}
            </button>
          )
        })}
      </div>
      {legend ? (
        <ul className="aura-month__legend">
          {legend.map((label, index) => (
            <li key={label}>
              <span className={`aura-day--${index + 1}`} aria-hidden />
              {label}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
