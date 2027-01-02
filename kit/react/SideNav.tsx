import type { ReactNode } from "react"
import type { TabItem } from "./BottomTabs"
import { cn } from "./cn"

export interface SideNavProps {
  items: TabItem[]
  value: string
  onChange: (id: string) => void
  /** Nom de l'app, masqué dans la version étroite. */
  title?: ReactNode
  /** Icônes au-dessus des libellés, pour une tablette. */
  compact?: boolean
  footer?: ReactNode
  label?: string
  className?: string
}

/** Menu latéral des grands écrans, avec les mêmes `items` que `BottomTabs`. */
export function SideNav({
  items,
  value,
  onChange,
  title,
  compact = false,
  footer,
  label = "Navigation principale",
  className,
}: SideNavProps) {
  return (
    <nav
      className={cn("aura-side", compact && "aura-side--compact", className)}
      aria-label={label}
    >
      {title && !compact ? <div className="aura-side__title">{title}</div> : null}
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-current={item.id === value ? "page" : undefined}
          className={cn("aura-side__item", item.cta && "aura-side__item--cta")}
          onClick={() => onChange(item.id)}
        >
          {item.icon}
          <span className="aura-side__label">{item.label}</span>
          {item.badge != null ? (
            <span className="aura-side__badge">{item.badge}</span>
          ) : null}
        </button>
      ))}
      {footer ? <div className="aura-side__footer">{footer}</div> : null}
    </nav>
  )
}
