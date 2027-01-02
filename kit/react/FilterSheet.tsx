import { useEffect, useRef, useState } from "react"
import { Chip } from "./Badge"
import { Button } from "./Button"
import { cn } from "./cn"
import { activeFilters, toggleFilter } from "./filters"
import type { FilterGroup, FilterValues } from "./filters"
import { XIcon } from "./icons"
import { Sheet } from "./Sheet"

const DEFAULT_LABELS = {
  open: "Filtrer",
  title: "Filtrer",
  clear: "Effacer",
  remove: (label: string) => `Retirer le filtre ${label}`,
  apply: (count: number) =>
    count === 0 ? "Aucun résultat" : `Voir ${count} ${count > 1 ? "résultats" : "résultat"}`,
}

export type FilterLabels = typeof DEFAULT_LABELS

export interface FilterBarProps {
  groups: FilterGroup[]
  value: FilterValues
  onChange: (value: FilterValues) => void
  /** Nombre de résultats pour ces filtres, affiché avant de valider. */
  countFor: (value: FilterValues) => number
  labels?: Partial<FilterLabels>
  className?: string
}

/**
 * Bouton « Filtrer » et filtres actifs, retirables un par un. Ouvre
 * `FilterSheet`. Un filtre actif reste toujours visible au-dessus des résultats.
 */
export function FilterBar({
  groups,
  value,
  onChange,
  countFor,
  labels,
  className,
}: FilterBarProps) {
  const text = { ...DEFAULT_LABELS, ...labels }
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLDivElement>(null)
  return (
    <div ref={opener} className={cn("aura-filters", className)}>
      <button type="button" className="aura-chip aura-press" onClick={() => setOpen(true)}>
        {text.open}
      </button>
      {activeFilters(groups, value).map((filter) => (
        <button
          key={`${filter.group.id}-${filter.value}`}
          type="button"
          className="aura-chip aura-chip--active aura-press"
          aria-label={text.remove(filter.label)}
          onClick={() => {
            onChange(toggleFilter(value, filter.group, filter.value))
            // Le bouton disparaît : le focus ne doit pas se perdre.
            opener.current?.querySelector("button")?.focus()
          }}
        >
          {filter.label}
          <XIcon size={14} />
        </button>
      ))}
      <FilterSheet
        open={open}
        onClose={() => setOpen(false)}
        groups={groups}
        value={value}
        onApply={onChange}
        countFor={countFor}
        labels={labels}
      />
    </div>
  )
}

export interface FilterSheetProps extends Omit<FilterBarProps, "onChange" | "className"> {
  open: boolean
  onClose: () => void
  onApply: (value: FilterValues) => void
}

/** Choix des filtres. Rien ne change avant d'avoir validé. */
export function FilterSheet({
  open,
  onClose,
  groups,
  value,
  onApply,
  countFor,
  labels,
}: FilterSheetProps) {
  const text = { ...DEFAULT_LABELS, ...labels }
  const [draft, setDraft] = useState(value)
  // Repart des filtres en place à chaque ouverture.
  useEffect(() => {
    if (open) setDraft(value)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={text.title}
      footer={
        <div className="aura-form__actions">
          <Button variant="outline" onClick={() => setDraft({})}>
            {text.clear}
          </Button>
          <Button
            onClick={() => {
              onApply(draft)
              onClose()
            }}
          >
            {text.apply(countFor(draft))}
          </Button>
        </div>
      }
    >
      <div className="aura-form">
        {groups.map((group) => (
          <div key={group.id} role="group" aria-label={group.label}>
            <h3 className="aura-h3">{group.label}</h3>
            <div className="aura-filters aura-filters--group">
              {group.options.map((option) => (
                <Chip
                  key={option.value}
                  active={draft[group.id]?.includes(option.value) ?? false}
                  onClick={() => setDraft(toggleFilter(draft, group, option.value))}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Sheet>
  )
}
