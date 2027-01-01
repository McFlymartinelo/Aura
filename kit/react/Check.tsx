import type { ReactNode } from "react"
import { cn } from "./cn"
import { CheckIcon } from "./icons"

export interface CheckProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Libellé accessible obligatoire (case seule). */
  label: string
  /** Remplace la coche, par exemple par le numéro d'une étape. */
  mark?: ReactNode
  disabled?: boolean
  className?: string
}

/** Case à cocher ronde, avec une zone tactile de 44 px. */
export function Check({
  checked,
  onChange,
  label,
  mark,
  disabled = false,
  className,
}: CheckProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={cn("aura-check", className)}
      onClick={() => onChange(!checked)}
    >
      <span className="aura-check__box">
        {mark ?? (checked ? <CheckIcon size={14} strokeWidth={3} /> : null)}
      </span>
    </button>
  )
}

export interface CheckRowProps extends Omit<CheckProps, "label"> {
  title: string
  meta?: ReactNode
  /** Rend le texte cliquable, pour ouvrir ou modifier la ligne. */
  onOpen?: () => void
  /** Lu avant le titre quand le texte est cliquable. */
  openLabel?: string
}

/** Ligne à cocher : la case et le texte sont deux actions distinctes. */
export function CheckRow({
  title,
  meta,
  onOpen,
  openLabel = "Modifier",
  className,
  ...check
}: CheckRowProps) {
  const text = (
    <>
      <span className="aura-check-row__title">{title}</span>
      {meta ? <span className="aura-check-row__meta">{meta}</span> : null}
    </>
  )
  return (
    <div
      className={cn(
        "aura-check-row",
        check.checked && "aura-check-row--done",
        className,
      )}
    >
      <Check {...check} label={title} />
      {onOpen ? (
        <button type="button" className="aura-check-row__text" onClick={onOpen}>
          <span className="aura-sr-only">{openLabel} </span>
          {text}
        </button>
      ) : (
        <div className="aura-check-row__text">{text}</div>
      )}
    </div>
  )
}
