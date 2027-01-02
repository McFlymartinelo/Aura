export type SortValue = string | number | null | undefined
export type SortDirection = "asc" | "desc"

/** Trie une copie. Les valeurs absentes restent à la fin dans les deux sens. */
export function sortRows<T>(
  rows: T[],
  value: (row: T) => SortValue,
  direction: SortDirection,
): T[] {
  const sign = direction === "asc" ? 1 : -1
  return [...rows].sort((a, b) => {
    const left = value(a)
    const right = value(b)
    if (left == null || right == null) {
      return Number(left == null) - Number(right == null)
    }
    if (typeof left === "number" && typeof right === "number") {
      return sign * (left - right)
    }
    return sign * String(left).localeCompare(String(right), "fr", { numeric: true })
  })
}
