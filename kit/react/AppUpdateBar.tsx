import { useState } from "react"
import { Button } from "./Button"
import { cn } from "./cn"
import { IconButton } from "./IconButton"
import { XIcon } from "./icons"
import { Sheet } from "./Sheet"
import type { UpdateOptions } from "./updates"
import { useAppUpdate } from "./useAppUpdate"

const DEFAULT_LABELS = {
  update: "Nouvelle version",
  ready: "Prête à charger",
  news: "Il y a du nouveau",
  done: "Application à jour",
  seeNews: "Voir les nouveautés",
  sheetTitle: "Quoi de neuf",
  reload: "Recharger",
  loading: "Chargement…",
  later: "Plus tard",
  close: "Fermer",
  gotIt: "Compris",
}

export type AppUpdateLabels = typeof DEFAULT_LABELS

export interface AppUpdateBarProps extends UpdateOptions {
  labels?: Partial<AppUpdateLabels>
  className?: string
}

/**
 * Annonce une nouvelle version et ses nouveautés, sans jamais recharger
 * d'office. À placer dans `aura-frame`, juste au-dessus de `BottomTabs` : la
 * barre est dans le flux, elle ne recouvre rien.
 */
export function AppUpdateBar({
  labels,
  className,
  ...options
}: AppUpdateBarProps) {
  const text = { ...DEFAULT_LABELS, ...labels }
  const { kind, loading, news, reload, dismiss } = useAppUpdate(options)
  const [open, setOpen] = useState(false)

  if (kind === "none") return null

  const isUpdate = kind === "update"
  const title = <span className="aura-update__title">{text[kind]}</span>

  function closeSheet() {
    setOpen(false)
    if (!isUpdate) dismiss()
  }

  const reloadLabel = loading ? text.loading : text.reload

  return (
    <>
      <div className={cn("aura-update", className)} role="status">
        {news.length > 0 ? (
          <button
            type="button"
            className="aura-update__text"
            onClick={() => setOpen(true)}
          >
            {title}
            <span className="aura-update__sub">{text.seeNews}</span>
          </button>
        ) : (
          <div className="aura-update__text">
            {title}
            {isUpdate ? (
              <span className="aura-update__sub">{text.ready}</span>
            ) : null}
          </div>
        )}
        {isUpdate ? (
          <Button size="sm" disabled={loading} onClick={() => void reload()}>
            {reloadLabel}
          </Button>
        ) : null}
        {kind === "done" ? null : (
          <IconButton
            label={isUpdate ? text.later : text.close}
            disabled={loading}
            onClick={dismiss}
          >
            <XIcon size={18} />
          </IconButton>
        )}
      </div>
      <Sheet
        open={open && news.length > 0}
        onClose={closeSheet}
        title={text.sheetTitle}
        footer={
          isUpdate ? (
            <Button block disabled={loading} onClick={() => void reload()}>
              {reloadLabel}
            </Button>
          ) : (
            <Button block onClick={closeSheet}>
              {text.gotIt}
            </Button>
          )
        }
      >
        <ul className="aura-news">
          {news.flatMap((release) =>
            release.items.map((item, index) => (
              <li key={`${release.id}-${index}`}>
                <strong>{item.title}</strong>
                {item.text}
              </li>
            )),
          )}
        </ul>
      </Sheet>
    </>
  )
}
