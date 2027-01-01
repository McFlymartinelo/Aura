import assert from "node:assert/strict"
import { it } from "node:test"
import { createInstallStore } from "../kit/react/installPrompt.ts"

function prompt(outcome = "accepted") {
  const event = new Event("beforeinstallprompt", { cancelable: true })
  event.prompt = async () => {}
  event.userChoice = Promise.resolve({ outcome, platform: "web" })
  return event
}

it("garde une proposition arrivée avant l'affichage de la carte", async () => {
  const target = new EventTarget()
  const store = createInstallStore(target)
  const event = prompt()
  target.dispatchEvent(event)
  assert.equal(event.defaultPrevented, false, "sans carte, le navigateur garde la main")
  assert.equal(store.getState().event, event)
  assert.equal(await store.install(), "accepted")
  assert.equal(store.getState().event, null)
  assert.equal(await store.install(), "unavailable")
})

it("prend la main et prévient quand une carte écoute", () => {
  const target = new EventTarget()
  const store = createInstallStore(target)
  let calls = 0
  const stop = store.subscribe(() => { calls += 1 })
  const event = prompt()
  target.dispatchEvent(event)
  assert.equal(event.defaultPrevented, true)
  target.dispatchEvent(new Event("appinstalled"))
  assert.deepEqual(store.getState(), { event: null, installed: true })
  assert.equal(calls, 2)
  stop()
  target.dispatchEvent(prompt())
  assert.equal(calls, 2)
})
