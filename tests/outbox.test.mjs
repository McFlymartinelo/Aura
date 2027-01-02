import assert from "node:assert/strict"
import { it } from "node:test"
import { createOutbox, nextToSend } from "../kit/react/outbox.ts"

const settle = async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setImmediate(r)) }

/** Un appareil : stockage, réseau et verrou partagés par ses onglets. */
function device({ full = false } = {}) {
  const data = new Map()
  const tabs = new Set()
  let locked = false
  const self = {
    data,
    online: true,
    full,
    setOnline(value) {
      self.online = value
      tabs.forEach((tab) => tab.connection())
    },
    tab(send, options) {
      let handlers
      const notify = (key) => tabs.forEach((tab) => tab !== handlers && tab.storage(key))
      const box = createOutbox({ storageKey: "file", send, ...options }, {
        storage: () => ({
          getItem: (key) => data.get(key) ?? null,
          setItem(key, value) {
            if (self.full) throw new Error("quota")
            data.set(key, value)
            notify(key)
          },
          removeItem(key) { data.delete(key); notify(key) },
        }),
        online: () => self.online,
        async lock(_, task) {
          if (locked) return false
          locked = true
          try { await task() } finally { locked = false }
          return true
        },
        listen(next) {
          handlers = next
          tabs.add(next)
          return () => tabs.delete(next)
        },
      })
      return { ...box, close: box.start() }
    },
  }
  return self
}
const payloads = (box) => box.getState().items.map((item) => item.payload)

it("garde hors connexion, survit à une fermeture, puis envoie dans l'ordre", async () => {
  const phone = device()
  phone.online = false
  const before = phone.tab(async () => assert.fail("hors connexion"))
  before.add("a")
  before.add("b")
  await settle()
  before.close()
  const sent = []
  const after = phone.tab(async (item) => { sent.push(item.payload); return { status: "done" } })
  assert.deepEqual(payloads(after), ["a", "b"])
  assert.equal(after.getState().online, false)
  phone.setOnline(true)
  await settle()
  assert.deepEqual(sent, ["a", "b"])
  assert.deepEqual(after.getState(), { items: [], sending: false, online: true, saved: true })
  assert.equal(phone.data.size, 0)
})

it("réessaie avec le même identifiant, de plus en plus tard", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] })
  const ids = []
  const box = device().tab(async (item) => {
    ids.push(item.id)
    if (ids.length === 1) throw new Error("coupure")
    return { status: ids.length < 3 ? "retry" : "done" }
  })
  box.add("a")
  await settle()
  t.mock.timers.tick(2000)
  await settle()
  assert.equal(ids.length, 2)
  t.mock.timers.tick(3999)
  await settle()
  assert.equal(ids.length, 2)
  t.mock.timers.tick(1)
  await settle()
  assert.equal(ids.length, 3)
  assert.equal(new Set(ids).size, 1)
  assert.deepEqual(payloads(box), [])
})

it("un envoi qui ne répond jamais ne bloque pas la file", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] })
  let calls = 0
  const box = device().tab(() => {
    calls += 1
    return calls === 1 ? new Promise(() => {}) : Promise.resolve({ status: "done" })
  }, { timeout: 1000 })
  box.add("a")
  await settle()
  t.mock.timers.tick(1000)
  await settle()
  assert.equal(box.getState().sending, false)
  t.mock.timers.tick(2000)
  await settle()
  assert.equal(calls, 2)
  assert.deepEqual(payloads(box), [])
})

it("un conflit retient les changements du même élément, pas les autres", async () => {
  const sent = []
  const box = device().tab(async (item) => {
    sent.push(item.payload)
    return item.payload === "v1" ? { status: "conflict", remote: "serveur" } : { status: "done" }
  })
  const id = box.add("v1", { key: "x" })
  box.add("v2", { key: "x" })
  box.add("autre", { key: "y" })
  await settle()
  assert.deepEqual(sent, ["v1", "autre"])
  assert.equal(box.getState().items[0].remote, "serveur")
  box.retry(id, "choisi")
  await settle()
  assert.deepEqual(sent, ["v1", "autre", "choisi", "v2"])
  assert.deepEqual(payloads(box), [])
})

it("un refus garde son motif ; l'abandonner libère la suite", async () => {
  const box = device().tab(async (item) =>
    item.payload === "non" ? { status: "rejected", message: "Montant invalide" } : { status: "done" })
  const id = box.add("non", { key: "x" })
  box.add("suite", { key: "x" })
  await settle()
  assert.equal(box.getState().items[0].message, "Montant invalide")
  box.discard(id)
  await settle()
  assert.deepEqual(payloads(box), [])
})

it("deux onglets ne perdent rien et n'envoient pas deux fois", async () => {
  const phone = device()
  const sent = []
  const send = async (item) => { await settle(); sent.push(item.payload); return { status: "done" } }
  const one = phone.tab(send)
  const two = phone.tab(send)
  one.add("a")
  two.add("b")
  one.add("c")
  for (let i = 0; i < 6; i += 1) await settle()
  assert.deepEqual(sent, ["a", "b", "c"])
  assert.deepEqual([payloads(one), payloads(two)], [[], []])
})

it("vider la file interrompt l'envoi et n'en garde rien", async () => {
  const phone = device()
  let signal
  const sent = []
  const box = phone.tab((item, s) => {
    sent.push(item.payload)
    if (item.payload !== "a") return Promise.resolve({ status: "done" })
    signal = s
    return new Promise(() => {})
  })
  box.add("a")
  box.add("b")
  await settle()
  box.clear()
  assert.equal(signal.aborted, true)
  assert.equal(phone.data.size, 0)
  await settle()
  assert.deepEqual(sent, ["a"])
  box.add("c")
  await settle()
  assert.deepEqual(sent, ["a", "c"])
})

it("stockage plein : la file marche en mémoire et le signale", async () => {
  const phone = device({ full: true })
  phone.online = false
  const box = phone.tab(async () => ({ status: "done" }))
  box.add("a")
  box.add("b")
  assert.equal(box.getState().saved, false)
  assert.deepEqual(payloads(box), ["a", "b"])
  phone.setOnline(true)
  await settle()
  assert.deepEqual(payloads(box), [])
})

it("ignore un stockage abîmé", () => {
  for (const raw of ["{", "null", "{}", '[null,1,{"id":"x"},{"id":1,"payload":1,"status":"waiting"}]']) {
    const phone = device()
    phone.online = false
    phone.data.set("file", raw)
    assert.deepEqual(payloads(phone.tab(async () => ({ status: "done" }))), [], raw)
  }
  assert.equal(nextToSend([]), undefined)
})
