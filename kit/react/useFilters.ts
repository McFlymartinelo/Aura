import { useState } from "react"
import { matchesFilters, matchesQuery } from "./filters"
import type { FilterValues } from "./filters"

export interface FiltersOptions<T> {
  items: T[]
  /** Textes où chercher. */
  text: (item: T) => string[]
  /** Valeur de l'élément pour chaque groupe de filtres. */
  values?: (item: T) => Record<string, string | string[] | undefined>
  initial?: FilterValues
}

/** Recherche et filtres sur une liste déjà chargée, sans tenir compte des accents. */
export function useFilters<T>({ items, text, values, initial = {} }: FiltersOptions<T>) {
  const [query, setQuery] = useState("")
  const [filters, setFilters] = useState<FilterValues>(initial)

  const find = (chosen: FilterValues) =>
    items.filter(
      (item) =>
        matchesQuery(query, text(item)) && matchesFilters(chosen, values?.(item) ?? {}),
    )

  return {
    query,
    setQuery,
    filters,
    setFilters,
    results: find(filters),
    /** Nombre de résultats avec d'autres filtres, pour `FilterSheet`. */
    countFor: (chosen: FilterValues) => find(chosen).length,
    clear() {
      setQuery("")
      setFilters({})
    },
  }
}
