import assert from "node:assert/strict"
import { it } from "node:test"
import { createBackStack } from "../kit/react/backStack.ts"

/** Historique simulé : `go` et les tâches différées sont asynchrones. */
function setup(initialDepth = 0, { deaf = false } = {}) {
  let index = initialDepth
  let entries = Array.from({ length: initialDepth + 1 }, (_, depth) => depth)
  const tasks = []
  const timers = []
  const travel = (delta) => {
    index += delta
    stack.onPop()
  }
  const stack = createBackStack({
    depth: () => entries[index] ?? 0,
    push: (depth) => {
      entries = [...entries.slice(0, index + 1), depth]
      index += 1
    },
    go: (delta) => { if (!deaf) tasks.push(() => travel(delta)) },
    defer: (task) => { tasks.push(task) },
    later: (task) => { timers.push(task) },
  })
  const settle = () => { while (tasks.length > 0) tasks.shift()() }
  const closed = []
  const open = (name, level) => {
    const release = stack.open({ level, close: () => { closed.push(name); release() } })
    return release
  }
  return { stack, open, closed, settle, travel, timers, index: () => index }
}

it("ferme un écran à la fois, du dessus vers le dessous", () => {
  const app = setup()
  // La fiche se monte avant l'onglet : l'ordre vient du niveau.
  app.open("fiche", 2)
  app.open("onglet", 0)
  app.settle()
  assert.equal(app.index(), 2)
  app.travel(-1)
  app.settle()
  assert.deepEqual(app.closed, ["fiche"])
  app.travel(-1)
  app.settle()
  assert.deepEqual(app.closed, ["fiche", "onglet"])
  assert.equal(app.index(), 0)
})

it("fermer avec la croix retire l'étape sans rien fermer d'autre", () => {
  const app = setup()
  app.open("onglet", 0)
  const release = app.open("panneau", 3)
  app.settle()
  release()
  release()
  app.settle()
  assert.equal(app.index(), 1)
  assert.deepEqual(app.closed, [])
  app.travel(-1)
  assert.deepEqual(app.closed, ["onglet"])
})

it("remplacer un panneau par un autre ne touche pas à l'historique", () => {
  const app = setup()
  const release = app.open("menu", 3)
  app.settle()
  release()
  app.open("formulaire", 3)
  app.settle()
  assert.equal(app.index(), 1)
  app.travel(-1)
  assert.deepEqual(app.closed, ["formulaire"])
})

it("ouvrir pendant un retour en cours garde les deux alignés", () => {
  const app = setup()
  const release = app.open("onglet", 0)
  app.settle()
  release()
  app.stack.schedule()
  app.open("autre", 0)
  app.settle()
  assert.equal(app.index(), 1)
})

it("après un rechargement ou un Suivant, revient à l'écran affiché", () => {
  const app = setup(2)
  app.stack.schedule()
  app.settle()
  assert.equal(app.index(), 0)
  app.travel(1)
  app.settle()
  assert.equal(app.index(), 0)
})

it("un panneau qui refuse de se fermer reste protégé au retour suivant", () => {
  const app = setup()
  let asked = 0
  app.stack.open({ level: 3, close: () => { asked += 1 } })
  app.settle()
  app.travel(-1)
  app.settle()
  assert.equal(app.index(), 1)
  app.travel(-1)
  assert.equal(asked, 2)
})

it("un navigateur qui ne répond pas ne bloque pas la suite", () => {
  const app = setup(1, { deaf: true })
  app.stack.schedule()
  app.settle()
  app.open("a", 1)
  app.open("b", 2)
  app.settle()
  assert.equal(app.index(), 1)
  app.timers.forEach((task) => task())
  app.settle()
  assert.equal(app.index(), 2)
})
