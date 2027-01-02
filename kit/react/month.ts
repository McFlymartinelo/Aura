/**
 * Calculs de calendrier. Les jours sont des textes « 2026-12-31 » et les mois
 * « 2026-12 » : pas de décalage d'un jour selon le fuseau horaire.
 */
export interface DayRange {
  from: string
  /** `null` tant que le dernier jour n'est pas choisi. */
  to: string | null
}

const DAY_MS = 86_400_000
const utc = (day: string) => new Date(`${day}T00:00:00Z`)
const toDay = (date: Date) => date.toISOString().slice(0, 10)

/** Aujourd'hui, à l'heure de l'appareil. */
export function localDay(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export const monthOf = (day: string) => day.slice(0, 7)

export function addDays(day: string, count: number): string {
  return toDay(new Date(utc(day).getTime() + count * DAY_MS))
}

export function addMonths(month: string, count: number): string {
  const date = utc(`${month}-01`)
  date.setUTCMonth(date.getUTCMonth() + count)
  return monthOf(toDay(date))
}

/** Même jour un autre mois, ramené au dernier jour si besoin (31 → 30). */
export function shiftMonth(day: string, count: number): string {
  const days = monthDays(addMonths(monthOf(day), count)).days
  return days[Math.min(Number(day.slice(8)), days.length) - 1] ?? day
}

/** Jours du mois et cases vides avant le 1er, la semaine commençant le lundi. */
export function monthDays(month: string): { lead: number; days: string[] } {
  const first = `${month}-01`
  const length = (utc(`${addMonths(month, 1)}-01`).getTime() - utc(first).getTime()) / DAY_MS
  return {
    lead: (utc(first).getUTCDay() + 6) % 7,
    days: Array.from({ length }, (_, index) => addDays(first, index)),
  }
}

/** Nombre de jours d'une période, bornes comprises. */
export function rangeLength({ from, to }: DayRange): number {
  return to === null ? 1 : (utc(to).getTime() - utc(from).getTime()) / DAY_MS + 1
}

/** Premier appui : début. Second : fin, dans n'importe quel ordre. */
export function pickRange(range: DayRange | null, day: string): DayRange {
  if (!range || range.to !== null) return { from: day, to: null }
  return day < range.from ? { from: day, to: range.from } : { from: range.from, to: day }
}

/** 0 sans valeur, puis 1 à 3 selon les seuils croissants. */
export function dayLevel(value: number | undefined, thresholds: number[]): number {
  if (!value || value < 0) return 0
  return Math.min(3, 1 + thresholds.filter((threshold) => value >= threshold).length)
}

export function formatDay(
  day: string,
  locale = "fr-FR",
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" },
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(utc(day))
}
