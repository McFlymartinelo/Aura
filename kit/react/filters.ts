/** Recherche et filtres, sans React. */
export interface FilterOption {
  value: string
  label: string
}

export interface FilterGroup {
  id: string
  label: string
  options: FilterOption[]
  /** Un seul choix à la fois. Défaut : plusieurs. */
  single?: boolean
}

/** Valeurs choisies par groupe. Un groupe absent ou vide ne filtre rien. */
export type FilterValues = Record<string, string[]>

/** Minuscules, sans accents : « Péage » → « peage ». */
export function plainText(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
}

const terms = (query: string) => plainText(query).split(/\s+/).filter(Boolean)

/** Vrai si chaque mot cherché se trouve dans l'un des textes. */
export function matchesQuery(query: string, texts: string[]): boolean {
  const content = texts.map(plainText)
  return terms(query).every((term) => content.some((text) => text.includes(term)))
}

/** Découpe un texte pour surligner les mots trouvés, accents conservés. */
export function highlightParts(
  text: string,
  query: string,
): { text: string; match: boolean }[] {
  const chars = Array.from(text)
  let plain = ""
  // Un caractère peut en donner zéro ou plusieurs une fois simplifié.
  const origin: number[] = []
  const empty = new Set<number>()
  chars.forEach((char, index) => {
    const simple = plainText(char)
    if (!simple) empty.add(index)
    plain += simple
    for (let i = 0; i < simple.length; i += 1) origin.push(index)
  })

  const marked = new Set<number>()
  for (const term of terms(query)) {
    for (let at = plain.indexOf(term); at !== -1; at = plain.indexOf(term, at + term.length)) {
      for (let i = at; i < at + term.length; i += 1) marked.add(origin[i] ?? -1)
    }
  }

  const parts: { text: string; match: boolean }[] = []
  chars.forEach((char, index) => {
    const last = parts.at(-1)
    // Un accent écrit à part suit la lettre qui le porte.
    const match = empty.has(index) ? Boolean(last?.match) : marked.has(index)
    if (last && last.match === match) last.text += char
    else parts.push({ text: char, match })
  })
  return parts
}

/** Dans un groupe, une valeur suffit ; tous les groupes actifs doivent convenir. */
export function matchesFilters(
  values: FilterValues,
  item: Record<string, string | string[] | undefined>,
): boolean {
  return Object.entries(values).every(([group, chosen]) => {
    if (chosen.length === 0) return true
    const own = item[group]
    return chosen.some((value) => (Array.isArray(own) ? own.includes(value) : own === value))
  })
}

export function toggleFilter(
  values: FilterValues,
  group: FilterGroup,
  value: string,
): FilterValues {
  const chosen = values[group.id] ?? []
  const next = chosen.includes(value)
    ? chosen.filter((item) => item !== value)
    : group.single
      ? [value]
      : [...chosen, value]
  return { ...values, [group.id]: next }
}

export interface ActiveFilter extends FilterOption {
  group: FilterGroup
}

/** Filtres actifs, dans l'ordre des groupes. */
export function activeFilters(groups: FilterGroup[], values: FilterValues): ActiveFilter[] {
  return groups.flatMap((group) =>
    group.options
      .filter((option) => values[group.id]?.includes(option.value))
      .map((option) => ({ ...option, group })),
  )
}
