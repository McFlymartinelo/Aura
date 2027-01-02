import assert from "node:assert/strict"
import { it } from "node:test"
import { createUndo } from "../kit/react/undo.ts"

const settle = () => new Promise((resolve) => setImmediate(resolve))

function setup(t, options) {
  t.mock.timers.enable({ apis: ["setTimeout"] })
  const log = []
  const store = createUndo(options)
  const show = (name, commit = () => { log.push(`commit ${name}`) }) =>
    store.show({ message: name, undo: () => log.push(`undo ${name}`), commit })
  return { log, store, show }
}

it("annuler empêche l'action définitive", (t) => {
  const { log, store, show } = setup(t)
  show("a")
  store.undo()
  store.undo()
  t.mock.timers.tick(60_000)
  assert.deepEqual(log, ["undo a"])
  assert.equal(store.getState().entry, null)
})

it("l'action part une fois, au bout du délai ou à l'action suivante", (t) => {
  const { log, store, show } = setup(t)
  show("a")
  t.mock.timers.tick(3000)
  show("b")
  assert.deepEqual(log, ["commit a"])
  t.mock.timers.tick(6999)
  assert.equal(store.getState().entry.message, "b")
  t.mock.timers.tick(1)
  assert.deepEqual(log, ["commit a", "commit b"])
})

it("le délai s'arrête pendant le survol puis repart de zéro", (t) => {
  const { log, store, show } = setup(t)
  show("a")
  t.mock.timers.tick(6000)
  store.hold()
  t.mock.timers.tick(60_000)
  assert.deepEqual(log, [])
  store.resume()
  t.mock.timers.tick(6999)
  assert.deepEqual(log, [])
  t.mock.timers.tick(1)
  assert.deepEqual(log, ["commit a"])
})

it("un échec remet l'élément et prévient", async (t) => {
  const errors = []
  const { log, show } = setup(t, { delay: 10, onError: (error) => errors.push(error.message) })
  show("a", async () => { throw new Error("refusé") })
  t.mock.timers.tick(10)
  await settle()
  assert.deepEqual(log, ["undo a"])
  assert.deepEqual(errors, ["refusé"])
})

it("en arrière-plan, seule une action qui attend le serveur est envoyée", (t) => {
  const { log, store, show } = setup(t, { delay: Infinity })
  store.show({ message: "local", undo() {} })
  store.flushPending()
  assert.equal(store.getState().entry.message, "local")
  t.mock.timers.tick(1e9)
  assert.equal(store.getState().entry.message, "local", "Infinity : pas de délai")
  show("a")
  store.flushPending()
  assert.deepEqual(log, ["commit a"])
})
