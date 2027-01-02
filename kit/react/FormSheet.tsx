import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { ActionError } from "./ActionError"
import { Button } from "./Button"
import type { ButtonVariant } from "./Button"
import { Sheet } from "./Sheet"

/** `true` : réussi, on ferme. `false` : refusé, déjà signalé. Texte : erreur à afficher. */
export type FormOutcome = boolean | string

export interface FormSheetProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  onSubmit: () => FormOutcome | Promise<FormOutcome>
  submitLabel?: string
  submitVariant?: ButtonVariant
  /** Affiche un bouton qui ferme sans rien faire. */
  cancelLabel?: string
  /** Affiche une seconde action. Demander confirmation si elle est définitive. */
  onRemove?: () => FormOutcome | Promise<FormOutcome>
  removeLabel?: string
  /** Affiché si l'action lève une erreur. */
  errorMessage?: string
  /** Reçoit l'erreur levée, pour la journaliser. */
  onError?: (error: unknown) => void
  className?: string
}

/** Formulaire dans un `Sheet`, avec envoi, erreur et chargement. */
export function FormSheet({
  open,
  onClose,
  title,
  description,
  children,
  onSubmit,
  submitLabel = "Enregistrer",
  submitVariant,
  cancelLabel,
  onRemove,
  removeLabel = "Supprimer",
  errorMessage = "Une erreur est survenue. Réessaie dans un instant.",
  onError,
  className,
}: FormSheetProps) {
  const [error, setError] = useState("")
  const [busy, setBusy] = useState<"submit" | "remove" | null>(null)
  // Un double appui arrive avant que le bouton ne soit désactivé.
  const running = useRef(false)

  useEffect(() => {
    if (open) setError("")
  }, [open])

  async function run(
    kind: "submit" | "remove",
    action: () => FormOutcome | Promise<FormOutcome>,
  ) {
    if (running.current) return
    running.current = true
    setBusy(kind)
    setError("")
    let outcome: FormOutcome
    try {
      outcome = await action()
    } catch (cause) {
      onError?.(cause)
      outcome = errorMessage
    }
    running.current = false
    setBusy(null)
    if (outcome === true) onClose()
    else if (outcome !== false) setError(outcome)
  }

  return (
    <Sheet
      open={open}
      // Fermer pendant l'envoi cacherait son résultat.
      onClose={() => {
        if (!running.current) onClose()
      }}
      title={title}
      description={description}
      className={className}
    >
      <form
        className="aura-form"
        onChange={() => setError("")}
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          void run("submit", onSubmit)
        }}
      >
        {children}
        <ActionError>{error}</ActionError>
        <div className="aura-form__actions">
          {cancelLabel ? (
            <Button variant="outline" disabled={busy !== null} onClick={onClose}>
              {cancelLabel}
            </Button>
          ) : null}
          <Button
            type="submit"
            variant={submitVariant}
            loading={busy === "submit"}
            disabled={busy !== null}
          >
            {submitLabel}
          </Button>
          {onRemove ? (
            <Button
              variant="ghost"
              className="aura-form__remove"
              loading={busy === "remove"}
              disabled={busy !== null}
              onClick={() => void run("remove", onRemove)}
            >
              {removeLabel}
            </Button>
          ) : null}
        </div>
      </form>
    </Sheet>
  )
}
