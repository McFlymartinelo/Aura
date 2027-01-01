/** Lit un nombre écrit à la française ou non. `null` si la saisie est incomplète. */
export function parseNumber(text: string): number | null {
  const clean = text.replace(/\s/g, "").replace(",", ".")
  return /^-?(\d+(\.\d+)?|\.\d+)$/.test(clean) ? Number(clean) : null
}

export function clampNumber(value: number, min = -Infinity, max = Infinity): number {
  return Math.min(max, Math.max(min, value))
}

function decimals(value: number): number {
  const [digits = "", exponent = "0"] = String(value).split("e")
  return Math.max(0, (digits.split(".")[1]?.length ?? 0) - Number(exponent))
}

/** Ajoute `delta` sans erreur d'arrondi (0,1 + 0,2 = 0,3), dans les bornes. */
export function stepNumber(value: number, delta: number, min?: number, max?: number): number {
  const precision = Math.min(20, Math.max(decimals(value), decimals(delta)))
  return clampNumber(Number((value + delta).toFixed(precision)), min, max)
}
