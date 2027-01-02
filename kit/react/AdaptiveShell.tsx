import type { ReactNode } from "react"
import { BottomTabs } from "./BottomTabs"
import type { BottomTabsProps, TabItem } from "./BottomTabs"
import { cn } from "./cn"
import { SideNav } from "./SideNav"
import { useDevice } from "./useDevice"

export interface AdaptiveShellProps {
  items: TabItem[]
  value: string
  onChange: (id: string) => void
  /** Nom de l'app, en haut du menu latéral sur ordinateur. */
  title?: ReactNode
  /** `AppBar`, puis `Screen` ou `SplitView`. */
  children: ReactNode
  /** Barres au-dessus des onglets : `UndoBar`, `AppUpdateBar`. */
  notice?: ReactNode
  sideFooter?: ReactNode
  tabsVariant?: BottomTabsProps["variant"]
  className?: string
}

/**
 * Coquille pleine largeur : onglets en bas sur téléphone, menu latéral sur
 * tablette et ordinateur. Remplace `aura-app` et `aura-frame`, qui gardent un
 * cadre de téléphone. Le contenu n'est pas recréé quand la largeur change.
 */
export function AdaptiveShell({
  items,
  value,
  onChange,
  title,
  children,
  notice,
  sideFooter,
  tabsVariant,
  className,
}: AdaptiveShellProps) {
  const device = useDevice()
  const phone = device === "phone"
  return (
    <div className={cn("aura-shell", className)}>
      {phone ? null : (
        <SideNav
          items={items}
          value={value}
          onChange={onChange}
          title={title}
          compact={device === "tablet"}
          footer={sideFooter}
        />
      )}
      <div className="aura-shell__main">
        {children}
        {notice}
        {phone ? (
          <BottomTabs items={items} value={value} onChange={onChange} variant={tabsVariant} />
        ) : null}
      </div>
    </div>
  )
}
