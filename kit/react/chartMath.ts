/** Calculs des graphiques, sans React ni DOM. */
export interface Scale {
  min: number
  max: number
  ticks: number[]
}

/** Échelle à graduations rondes qui contient toutes les valeurs. */
export function niceScale(values: number[], zero = false, steps = 3): Scale {
  const all = zero || values.length === 0 ? [...values, 0] : values
  let low = Math.min(...all)
  let high = Math.max(...all)
  if (low === high) {
    const margin = Math.abs(low) * 0.1 || 1
    if (!zero || low < 0) low -= margin
    if (!zero || high >= 0) high += margin
  }
  const rough = (high - low) / steps
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 2.5, 5].find((n) => n * power >= rough) ?? 10) * power
  const first = Math.floor(low / step + 1e-9)
  const last = Math.ceil(high / step - 1e-9)
  const ticks = Array.from({ length: last - first + 1 }, (_, index) =>
    Number(((first + index) * step).toPrecision(12)),
  )
  return { min: ticks[0] ?? 0, max: ticks.at(-1) ?? 1, ticks }
}

/** Tracé d'une ligne. Une valeur `null` coupe la ligne. */
export function linePath(
  values: (number | null)[],
  x: (index: number) => number,
  y: (value: number) => number,
): string {
  let pen = "M"
  return values
    .map((value, index) => {
      if (value === null) {
        pen = "M"
        return ""
      }
      const point = `${pen}${x(index)} ${y(value)}`
      pen = "L"
      return point
    })
    .join("")
}

/** Barre arrondie du côté de sa valeur, droite sur la ligne de base. */
export function barPath(
  center: number,
  width: number,
  base: number,
  end: number,
): string {
  const side = Math.sign(end - base)
  const radius = Math.min(4, width / 2, Math.abs(end - base))
  const left = center - width / 2
  const turn = end - side * radius
  return `M${left} ${base}V${turn}Q${left} ${end} ${left + radius} ${end}H${left + width - radius}Q${left + width} ${end} ${left + width} ${turn}V${base}Z`
}

/** Une étiquette sur combien afficher pour qu'elles ne se touchent pas. */
export function labelStep(labels: string[], slot: number): number {
  const longest = Math.max(0, ...labels.map((label) => label.length))
  return Math.max(1, Math.ceil((longest * 6.5 + 8) / slot))
}
