import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { describe, it } from "node:test"
import {
  createUpdateWatcher,
  parseReleases,
  unseenReleases,
} from "../kit/react/updates.ts"

const release = (id) => ({ id, items: [{ title: `T${id}`, text: "x" }] })
const NEWS = [release("c"), release("b"), release("a")]
const ids = (list) => list.map((r) => r.id)
const settle = () => new Promise((resolve) => setImmediate(resolve))

class Worker extends EventTarget {
  messages = []
  constructor(state) {
    super()
    this.state = state
  }
  postMessage(message) {
    this.messages.push(message)
  }
  become(state) {
    this.state = state
    this.dispatchEvent(new Event("statechange"))
  }
}

function memory(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: (key) => map.delete(key),
  }
}

async function setup(t, { seen = "c", waiting = null, controlled = true, reloaded = false, options = {} } = {}) {
  const active = new Worker("activated")
  const registration = Object.assign(new EventTarget(), {
    active, waiting, installing: null, update: async () => {},
  })
  const container = Object.assign(new EventTarget(), {
    controller: controlled ? active : null,
    ready: Promise.resolve(registration),
  })
  const env = {
    container,
    local: memory(seen ? { "aura-news-seen": seen } : {}),
    session: memory(reloaded ? { "aura-reloaded": "1" } : {}),
    fetchJson: async () => NEWS,
    reloads: 0,
    reload() { env.reloads += 1 },
    onVisible: () => () => {},
  }
  const watcher = createUpdateWatcher(options, env)
  t.after(watcher.start())
  await settle()
  return {
    watcher, env, container, registration,
    async install() {
      const worker = new Worker("installing")
      registration.installing = worker
      registration.dispatchEvent(new Event("updatefound"))
      registration.installing = null
      registration.waiting = worker
      worker.become("installed")
      await settle()
      return worker
    },
  }
}

describe("nouveautés", () => {
  it("écarte les entrées mal formées", () => {
    assert.deepEqual(parseReleases("<html>"), [])
    assert.deepEqual(parseReleases([null, { id: 1, items: [] }, { id: "x" }, { id: "y", items: [{ title: "T" }] }]), [])
    assert.deepEqual(parseReleases(NEWS), NEWS)
  })

  it("garde celles manquées, ou la dernière si on ignore où on en était", () => {
    assert.deepEqual(ids(unseenReleases(NEWS, "a")), ["c", "b"])
    assert.deepEqual(ids(unseenReleases(NEWS, "c")), [])
    assert.deepEqual(ids(unseenReleases(NEWS, null)), ["c"])
    assert.deepEqual(unseenReleases([], null), [])
  })

  it("le modèle whats-new.json est valide", () => {
    const raw = JSON.parse(readFileSync(new URL("../kit/pwa/whats-new.json", import.meta.url), "utf8"))
    assert.deepEqual(parseReleases(raw), raw)
  })
})

describe("suivi des versions", () => {
  it("annonce une version trouvée en cours de route, sans recharger", async (t) => {
    const app = await setup(t, { seen: "a" })
    app.watcher.dismiss() // ferme les nouveautés de la version en place
    app.env.local.setItem("aura-news-seen", "b")
    await app.install()
    const state = app.watcher.getState()
    assert.equal(state.kind, "update")
    assert.deepEqual(ids(state.news), ["c"])
    assert.equal(app.env.reloads, 0)
  })

  it("annonce une version qui attendait déjà à l'ouverture", async (t) => {
    const app = await setup(t, { waiting: new Worker("installed") })
    assert.equal(app.watcher.getState().kind, "update")
  })

  it("active la version en attente, puis recharge une seule fois", async (t) => {
    const app = await setup(t)
    const worker = await app.install()
    await app.watcher.reload()
    assert.deepEqual(worker.messages, [{ type: "SKIP_WAITING" }])
    assert.equal(app.env.reloads, 0)
    worker.become("activated")
    app.container.dispatchEvent(new Event("controllerchange"))
    assert.equal(app.env.reloads, 1)
  })

  it("recharge quand même si l'activation ne répond pas", async (t) => {
    const app = await setup(t)
    await app.install()
    t.mock.timers.enable({ apis: ["setTimeout"] })
    await app.watcher.reload()
    t.mock.timers.tick(4_000)
    assert.equal(app.env.reloads, 1)
  })

  it("attend beforeReload, et s'arrête s'il refuse ou échoue", async (t) => {
    t.mock.method(console, "error", () => {})
    for (const beforeReload of [() => false, async () => { throw new Error("hors ligne") }]) {
      const app = await setup(t, { options: { beforeReload } })
      const worker = await app.install()
      await app.watcher.reload()
      assert.deepEqual(worker.messages, [])
      assert.deepEqual([app.watcher.getState().kind, app.watcher.getState().loading], ["update", false])
    }
    let release
    const app = await setup(t, { options: { beforeReload: () => new Promise((r) => { release = r }) } })
    const worker = await app.install()
    const pending = app.watcher.reload()
    assert.equal(app.watcher.getState().loading, true)
    assert.deepEqual(worker.messages, [])
    release()
    await pending
    assert.equal(worker.messages.length, 1)
  })

  it("« Plus tard » vaut pour cette version, pas pour la suivante", async (t) => {
    const app = await setup(t)
    await app.install()
    app.watcher.dismiss()
    assert.equal(app.watcher.getState().kind, "none")
    await app.install()
    assert.equal(app.watcher.getState().kind, "update")
  })

  it("activée depuis un autre onglet : propose de recharger, sans le faire", async (t) => {
    const app = await setup(t)
    app.container.dispatchEvent(new Event("controllerchange"))
    await settle()
    assert.equal(app.watcher.getState().kind, "update")
    assert.equal(app.env.reloads, 0)
    await app.watcher.reload()
    assert.equal(app.env.reloads, 1)
  })

  it("confirme après le rechargement, puis s'efface", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] })
    const app = await setup(t, { seen: "a", reloaded: true })
    assert.equal(app.watcher.getState().kind, "done")
    assert.equal(app.env.local.getItem("aura-news-seen"), "c")
    t.mock.timers.tick(3_000)
    assert.equal(app.watcher.getState().kind, "none")
  })

  it("montre les nouveautés d'une version arrivée toute seule, une fois", async (t) => {
    const app = await setup(t, { seen: "b" })
    assert.equal(app.watcher.getState().kind, "news")
    app.watcher.dismiss()
    assert.equal(app.env.local.getItem("aura-news-seen"), "c")
  })

  it("première visite : rien n'est « nouveau »", async (t) => {
    const app = await setup(t, { seen: null, controlled: false })
    app.container.dispatchEvent(new Event("controllerchange")) // clients.claim()
    await settle()
    assert.equal(app.watcher.getState().kind, "none")
    assert.equal(app.env.local.getItem("aura-news-seen"), "c")
  })

  it("ne fait rien sans service worker", () => {
    const watcher = createUpdateWatcher({}, { container: undefined, local: memory(), session: memory() })
    watcher.start()()
    assert.equal(watcher.getState().kind, "none")
  })
})

describe("aura add AppUpdateBar", () => {
  it("apporte ce qui manque sans écraser les fichiers de l'app", (t) => {
    const dir = mkdtempSync(path.join(tmpdir(), "aura-add-"))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    const cli = (...args) => execFileSync(process.execPath, [path.resolve(import.meta.dirname, "../cli/aura.mjs"), ...args, "--dir", dir], { encoding: "utf8" })
    cli("init", "--name", "Essai")
    const react = path.join(dir, "src/aura/react")
    for (const file of ["AppUpdateBar.tsx", "useAppUpdate.ts", "updates.ts"]) rmSync(path.join(react, file))
    writeFileSync(path.join(react, "Button.tsx"), "// personnalisé")
    writeFileSync(path.join(dir, "src/aura/aura.css"), "/* ancien */")
    const output = cli("add", "AppUpdateBar")
    for (const file of ["AppUpdateBar.tsx", "useAppUpdate.ts", "updates.ts"]) assert.ok(existsSync(path.join(react, file)), file)
    assert.equal(readFileSync(path.join(react, "Button.tsx"), "utf8"), "// personnalisé")
    assert.match(output, /\.aura-update/)
  })
})
