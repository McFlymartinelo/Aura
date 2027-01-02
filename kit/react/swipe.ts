/** Position d'une ligne pendant le geste, avec un léger dépassement. */
export function swipeOffset(from: number, delta: number, width: number): number {
  return Math.min(0, Math.max(-width * 1.1, from + delta))
}

/** Position au relâchement : ouverte (`-width`) ou fermée (`0`). */
export function swipeRest(offset: number, from: number, width: number): number {
  const needed = from === 0 ? 0.3 : 0.75
  return offset < -width * needed ? -width : 0
}
