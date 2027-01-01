/**
 * Pile des écrans et panneaux ouverts, reflétée dans l'historique du
 * navigateur : le retour du téléphone ferme ce qui est au-dessus au lieu de
 * quitter l'app. Sans DOM ni React, pour rester testable.
 */
export interface BackLayer {
  /** Plus grand = plus au-dessus. À égalité, le dernier ouvert est au-dessus. */
  level: number
  close: () => void
}

export interface HistoryPort {
  /** Profondeur enregistrée dans l'étape d'historique courante. */
  depth: () => number
  push: (depth: number) => void
  /** Asynchrone : se termine par un appel à `onPop`. */
  go: (delta: number) => void
  defer: (task: () => void) => void
  /** Délai au bout duquel on n'attend plus la réponse de `go`. */
  later: (task: () => void) => void
}

export interface BackStack {
  /** Réaligne l'historique sur les écrans ouverts. */
  schedule: () => void
  /** Déclare un écran ouvert. Renvoie de quoi le retirer. */
  open: (layer: BackLayer) => () => void
  onPop: () => void
}

export function createBackStack(history: HistoryPort): BackStack {
  const layers: BackLayer[] = []
  let scheduled = false
  /** Numéro du déplacement attendu, 0 sinon. */
  let travelling = 0
  let travels = 0

  // Différé : une fermeture suivie d'une ouverture dans le même rendu
  // s'annulent et ne touchent pas à l'historique.
  function schedule() {
    if (scheduled) return
    scheduled = true
    history.defer(() => {
      scheduled = false
      reconcile()
    })
  }

  function reconcile() {
    if (travelling) return
    const depth = history.depth()
    for (let next = depth + 1; next <= layers.length; next += 1) history.push(next)
    if (depth <= layers.length) return

    travels += 1
    const travel = travels
    travelling = travel
    history.go(layers.length - depth)
    history.later(() => {
      if (travelling !== travel) return
      travelling = 0
      // Seulement s'il reste un écran à protéger : inutile d'insister sinon.
      if (layers.length > history.depth()) schedule()
    })
  }

  return {
    schedule,
    open(layer) {
      const index = layers.findIndex((item) => item.level > layer.level)
      layers.splice(index === -1 ? layers.length : index, 0, layer)
      schedule()
      return () => {
        const position = layers.indexOf(layer)
        if (position === -1) return
        layers.splice(position, 1)
        schedule()
      }
    },
    onPop() {
      if (travelling) {
        travelling = 0
      } else {
        for (const layer of layers.slice(history.depth()).reverse()) layer.close()
      }
      schedule()
    },
  }
}
