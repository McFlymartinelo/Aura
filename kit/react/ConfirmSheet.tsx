import type { ReactNode } from "react"
import { FormSheet } from "./FormSheet"
import type { FormOutcome } from "./FormSheet"

export interface ConfirmSheetProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  /** Dire ce qui sera perdu : combien, lequel. */
  children?: ReactNode
  /** Même convention que `FormSheet` : `true` ferme, un texte est une erreur. */
  onConfirm: () => FormOutcome | Promise<FormOutcome>
  confirmLabel?: string
  cancelLabel?: string
  /** Bouton rouge. Défaut : vrai. */
  danger?: boolean
  errorMessage?: string
  onError?: (error: unknown) => void
}

/**
 * Confirmation d'une action définitive. Si l'action peut s'annuler, préférer
 * `useUndo` et `UndoBar`, qui n'interrompent pas.
 */
export function ConfirmSheet({
  children,
  onConfirm,
  confirmLabel = "Supprimer",
  cancelLabel = "Annuler",
  danger = true,
  ...rest
}: ConfirmSheetProps) {
  return (
    <FormSheet
      {...rest}
      onSubmit={onConfirm}
      submitLabel={confirmLabel}
      submitVariant={danger ? "danger" : "primary"}
      cancelLabel={cancelLabel}
    >
      {children ? <div className="aura-body">{children}</div> : null}
    </FormSheet>
  )
}
