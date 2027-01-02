import { useState } from "react"
import type { ReactNode } from "react"
import { cn } from "./cn"
import { ChevronDownIcon } from "./icons"
import { ListRow } from "./ListRow"
import type { ListRowProps } from "./ListRow"
import { sortRows } from "./sort"
import type { SortDirection, SortValue } from "./sort"
import { useElementWidth } from "./useElementWidth"

export interface DataColumn<T> {
  id: string
  label: string
  /** Valeur triée, et affichée sans `render`. */
  value: (row: T) => SortValue
  render?: (row: T) => ReactNode
  /** Aligne à droite. */
  numeric?: boolean
  /** Masquée quand la place manque. */
  optional?: boolean
}

export interface DataListProps<T> {
  /** Nom du tableau, pour les lecteurs d'écran. */
  label: string
  rows: T[]
  rowKey: (row: T) => string
  /** La première colonne nomme la ligne ; elle ouvre le détail. */
  columns: DataColumn<T>[]
  /** La même ligne sur téléphone. */
  row: (row: T) => Pick<ListRowProps, "title" | "subtitle" | "meta" | "icon">
  onSelect?: (row: T) => void
  selectedKey?: string | null
  defaultSort?: { id: string; direction: SortDirection }
  empty?: ReactNode
  className?: string
}

const TABLE_MIN = 420
const ALL_COLUMNS_MIN = 720

/** Liste sur téléphone, tableau triable dès que la place le permet. */
export function DataList<T>({
  label,
  rows,
  rowKey,
  columns,
  row,
  onSelect,
  selectedKey = null,
  defaultSort,
  empty,
  className,
}: DataListProps<T>) {
  const { ref, width } = useElementWidth<HTMLDivElement>()
  const [sort, setSort] = useState(defaultSort)
  const sorter = columns.find((column) => column.id === sort?.id)
  const sorted = sorter && sort ? sortRows(rows, sorter.value, sort.direction) : rows

  let content: ReactNode
  if (rows.length === 0) {
    content = empty
  } else if (width < TABLE_MIN) {
    content = (
      <div className="aura-list" role="list" aria-label={label}>
        {sorted.map((item) => (
          <div key={rowKey(item)} role="listitem">
            <ListRow
              {...row(item)}
              className={cn(rowKey(item) === selectedKey && "aura-row--on")}
              onClick={onSelect ? () => onSelect(item) : undefined}
            />
          </div>
        ))}
      </div>
    )
  } else {
    const shown = columns.filter((column) => !column.optional || width >= ALL_COLUMNS_MIN)
    content = (
      <table className="aura-table aura-table--rows">
        <caption className="aura-sr-only">{label}</caption>
        <thead>
          <tr>
            {shown.map((column) => {
              const direction = sort?.id === column.id ? sort.direction : null
              return (
                <th
                  key={column.id}
                  scope="col"
                  className={cn(column.numeric && "aura-table__num")}
                  aria-sort={
                    direction ? (direction === "asc" ? "ascending" : "descending") : undefined
                  }
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSort({ id: column.id, direction: direction === "asc" ? "desc" : "asc" })
                    }
                  >
                    {column.label}
                    <ChevronDownIcon
                      size={14}
                      className={cn("aura-table__sort", direction && `aura-table__sort--${direction}`)}
                    />
                  </button>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((item) => {
            const key = rowKey(item)
            const selected = key === selectedKey
            return (
              <tr
                key={key}
                className={cn(
                  onSelect && "aura-table__row--action",
                  selected && "aura-table__row--on",
                )}
                onClick={onSelect ? () => onSelect(item) : undefined}
              >
                {shown.map((column, index) => {
                  const cell = column.render?.(item) ?? column.value(item)
                  return (
                    <td key={column.id} className={cn(column.numeric && "aura-table__num")}>
                      {index === 0 && onSelect ? (
                        // Le clic remonte à la ligne ; le bouton sert au clavier.
                        <button type="button" aria-pressed={selected}>{cell}</button>
                      ) : (
                        cell
                      )}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    )
  }

  return (
    <div ref={ref} className={cn("aura-data", className)}>
      {content}
    </div>
  )
}
