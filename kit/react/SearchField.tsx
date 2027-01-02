import { useRef } from "react"
import type { InputHTMLAttributes } from "react"
import { cn } from "./cn"
import { highlightParts } from "./filters"
import { IconButton } from "./IconButton"
import { SearchIcon, XIcon } from "./icons"

export interface SearchFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> {
  /** Libellé pour les lecteurs d'écran. */
  label: string
  value: string
  onChange: (value: string) => void
  clearLabel?: string
}

/** Champ de recherche avec bouton pour effacer. */
export function SearchField({
  label,
  value,
  onChange,
  clearLabel = "Effacer la recherche",
  className,
  ...rest
}: SearchFieldProps) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className={cn("aura-search", className)}>
      <SearchIcon />
      <input
        autoComplete="off"
        enterKeyHint="search"
        {...rest}
        ref={input}
        type="search"
        className="aura-input"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value ? (
        <IconButton
          label={clearLabel}
          onClick={() => {
            onChange("")
            input.current?.focus()
          }}
        >
          <XIcon size={18} />
        </IconButton>
      ) : null}
    </div>
  )
}

/** Texte avec les mots cherchés surlignés. */
export function Highlight({ text, query }: { text: string; query: string }) {
  return highlightParts(text, query).map((part, index) =>
    part.match ? (
      <mark key={index} className="aura-mark">{part.text}</mark>
    ) : (
      part.text
    ),
  )
}
