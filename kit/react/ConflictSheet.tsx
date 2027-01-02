import type { ReactNode } from "react"
import { Sheet } from "./Sheet"

export interface ConflictVersion {
  /** Ce qui diffère, par exemple le montant. */
  title: ReactNode
  /** D'où vient cette version : appareil, date. */
  detail?: ReactNode
}

export interface ConflictSheetProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  description?: ReactNode
  /** Version de cet appareil. */
  local: ConflictVersion
  /** Version du serveur. */
  remote: ConflictVersion
  onChoose: (side: "local" | "remote") => void
}

/** Deux versions d'un même élément : l'utilisateur choisit, rien n'est deviné. */
export function ConflictSheet({
  title = "Quelle version garder ?",
  local,
  remote,
  onChoose,
  ...rest
}: ConflictSheetProps) {
  return (
    <Sheet {...rest} title={title}>
      <div className="aura-stack">
        {([["local", local], ["remote", remote]] as const).map(([side, version]) => (
          <button
            key={side}
            type="button"
            className="aura-choice aura-press"
            onClick={() => onChoose(side)}
          >
            <strong>{version.title}</strong>
            {version.detail ? <span>{version.detail}</span> : null}
          </button>
        ))}
      </div>
    </Sheet>
  )
}
