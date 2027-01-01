import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { deviceFor } from "../kit/react/device.ts"
import { createPoller } from "../kit/react/polling.ts"
import { holdWakeLock } from "../kit/react/wakeLock.ts"

const settle = () => new Promise((resolve) => setImmediate(resolve))

class Page extends EventTarget {
  visibilityState = "visible"
  show(state) {
    this.visibilityState = state
    this.dispatchEvent(new Event("visibilitychange"))
  }
}

describe("polling", () => {
  function setup(t, run, delay = 1000) {
    t.mock.timers.enable({ apis: ["setTimeout"] })
    const page = new Page()
    const poller = createPoller(run, () => delay, page)
    t.after(poller.stop)
    return { page, poller }
  }

  it("attend la fin d'un tour avant de compter le suivant", async (t) => {
    let calls = 0
    let finish
    const { poller } = setup(t, () => {
      calls += 1
      return new Promise((resolve) => { finish = resolve })
    })
    poller.start()
    t.mock.timers.tick(5000)
    assert.equal(calls, 1)
    finish()
    await settle()
    t.mock.timers.tick(999)
    assert.equal(calls, 1)
    t.mock.timers.tick(1)
    assert.equal(calls, 2)
  })

  it("se met en pause cachée et repart tout de suite au retour", async (t) => {
    let calls = 0
    const { page, poller } = setup(t, () => { calls += 1 })
    poller.start()
    await settle()
    page.show("hidden")
    t.mock.timers.tick(60_000)
    assert.equal(calls, 1)
    page.show("visible")
    assert.equal(calls, 2)
    poller.stop()
    await settle()
    page.show("visible")
    t.mock.timers.tick(60_000)
    assert.equal(calls, 2)
  })

  it("continue après une erreur", async (t) => {
    let calls = 0
    const { poller } = setup(t, () => { calls += 1; throw new Error("réseau") })
    poller.start()
    await settle()
    t.mock.timers.tick(1000)
    assert.equal(calls, 2)
  })

  it("un délai nul ou invalide ne fait qu'un tour", async (t) => {
    for (const delay of [0, -1, Number.NaN]) {
      let calls = 0
      const page = new Page()
      const poller = createPoller(() => { calls += 1 }, () => delay, page)
      poller.start()
      await settle()
      await settle()
      assert.equal(calls, 1)
      poller.stop()
    }
    t.diagnostic("aucune boucle")
  })
})

describe("écran allumé", () => {
  class Lock extends EventTarget {
    released = false
    async release() {
      this.released = true
      this.dispatchEvent(new Event("release"))
    }
  }

  it("redemande au retour et relâche à la fin", async () => {
    const page = new Page()
    const locks = []
    const stop = holdWakeLock({ request: async () => { locks.push(new Lock()); return locks.at(-1) } }, page)
    await settle()
    page.show("visible")
    await settle()
    assert.equal(locks.length, 1, "déjà actif : pas de second verrou")
    await locks[0].release()
    page.show("hidden")
    page.show("visible")
    await settle()
    assert.equal(locks.length, 2)
    stop()
    await settle()
    assert.equal(locks[1].released, true)
  })

  it("relâche un verrou obtenu trop tard, et accepte un refus", async () => {
    const lock = new Lock()
    holdWakeLock({ request: async () => lock }, new Page())()
    await settle()
    assert.equal(lock.released, true)
    holdWakeLock({ request: async () => { throw new Error("batterie") } }, new Page())()
    await settle()
  })
})

it("appareil : un téléphone couché reste un téléphone", () => {
  for (const [width, height, expected] of [
    [375, 812, "phone"], [599, 900, "phone"], [844, 390, "phone"], [1400, 449, "phone"],
    [600, 450, "tablet"], [1279, 800, "tablet"], [1280, 800, "desktop"],
  ]) assert.equal(deviceFor(width, height), expected, `${width}×${height}`)
})
