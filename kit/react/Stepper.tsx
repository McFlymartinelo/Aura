import { useId, useState } from "react"
import { cn } from "./cn"
import { IconButton } from "./IconButton"
import { MinusIcon, PlusIcon } from "./icons"
import { clampNumber, parseNumber, stepNumber } from "./number"

export interface StepperProps {
  label: string
  value: number
  onChange: (value: number) => void
  step?: number
  min?: number
  max?: number
  /** Affichée sous le nombre : « kg », « min »… */
  unit?: string
  hint?: string
  format?: (value: number) => string
  disabled?: boolean
  className?: string
}

const NUMBER = new Intl.NumberFormat("fr-FR", {
  useGrouping: false,
  maximumFractionDigits: 10,
})

/**
 * Nombre réglable au doigt (− / +) ou au clavier. `onChange` ne reçoit que des
 * nombres complets et dans les bornes.
 */
export function Stepper({
  label,
  value,
  onChange,
  step = 1,
  min,
  max,
  unit,
  hint,
  format = NUMBER.format,
  disabled = false,
  className,
}: StepperProps) {
  const id = useId()
  // Pendant la saisie, le texte reste tel quel : « 57, » n'est pas un nombre.
  const [text, setText] = useState<string | null>(null)

  function emit(next: number) {
    if (next !== value) onChange(next)
  }

  function move(delta: number) {
    setText(null)
    emit(stepNumber(value, delta, min, max))
  }

  function type(nextText: string) {
    setText(nextText)
    const next = parseNumber(nextText)
    if (next !== null && next === clampNumber(next, min, max)) emit(next)
  }

  /** Fin de saisie : une valeur hors bornes est ramenée à la plus proche. */
  function commit() {
    const next = text === null ? null : parseNumber(text)
    setText(null)
    if (next !== null) emit(clampNumber(next, min, max))
  }

  return (
    <div className={cn("aura-field", className)}>
      <label className="aura-label" htmlFor={id}>
        {label}
      </label>
      <div className="aura-stepper">
        <IconButton
          label={`Diminuer : ${label}`}
          disabled={disabled || (min !== undefined && value <= min)}
          onClick={() => move(-step)}
        >
          <MinusIcon size={18} />
        </IconButton>
        <div className="aura-stepper__value">
          <input
            id={id}
            inputMode={min !== undefined && min >= 0 ? "decimal" : "text"}
            autoComplete="off"
            disabled={disabled}
            aria-describedby={
              [unit ? `${id}-unit` : null, hint ? `${id}-hint` : null]
                .filter(Boolean)
                .join(" ") || undefined
            }
            value={text ?? format(value)}
            onFocus={(event) => event.target.select()}
            onChange={(event) => type(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              // Entrée peut envoyer le formulaire : la valeur doit être prête.
              if (event.key === "Enter") commit()
            }}
          />
          {unit ? <span id={`${id}-unit`}>{unit}</span> : null}
        </div>
        <IconButton
          label={`Augmenter : ${label}`}
          disabled={disabled || (max !== undefined && value >= max)}
          onClick={() => move(step)}
        >
          <PlusIcon size={18} />
        </IconButton>
      </div>
      {hint ? (
        <p className="aura-hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}
