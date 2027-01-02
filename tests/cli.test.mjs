import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { it } from "node:test"

const CLI = path.resolve(import.meta.dirname, "../cli/aura.mjs")
const aura = (...args) => execFileSync(process.execPath, [CLI, ...args], { encoding: "utf8" })

function project(t, css = "") {
  const dir = mkdtempSync(path.join(tmpdir(), "aura-cli-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(path.join(dir, "src/aura"), { recursive: true })
  writeFileSync(path.join(dir, "src/aura/aura.css"), css)
  return dir
}

const ADDED = [
  "Sheet", "FormSheet", "Check", "Stepper", "Page", "LoadingCard", "ErrorCard", "ActionError",
  "PwaInstallCard", "useBackLayer", "usePolling", "useWakeLock", "useMediaQuery", "useDevice",
  "AdaptiveShell", "Chart", "ConfirmSheet", "ConflictSheet", "DataList", "FilterSheet", "MonthGrid",
  "SearchField", "SideNav", "Sparkline", "SplitView", "SwipeRow", "SyncBar", "Tour", "UndoBar",
  "useElementWidth", "useFilters", "useOutbox", "useTour", "useUndo", "outbox",
]

it("chaque ajout s'installe seul avec les fichiers dont il dépend", (t) => {
  for (const name of ADDED) {
    const dir = project(t)
    aura("add", name, "--dir", dir)
    const react = path.join(dir, "src/aura/react")
    const files = readdirSync(react)
    assert.ok(files.some((file) => file.startsWith(`${name}.ts`)), name)
    for (const file of files) {
      const source = readFileSync(path.join(react, file), "utf8")
      for (const [, dependency] of source.matchAll(/from "\.\/([^"]+)"/g)) {
        assert.ok(
          existsSync(path.join(react, `${dependency}.ts`)) || existsSync(path.join(react, `${dependency}.tsx`)),
          `${name} : ${file} importe ${dependency}`,
        )
      }
    }
  }
})

it("signale les styles absents, et seulement ceux-là", (t) => {
  assert.match(aura("add", "FormSheet", "--dir", project(t)), /\.aura-form/)
  const complete = project(t, readFileSync(path.resolve(import.meta.dirname, "../kit/aura.css"), "utf8"))
  assert.doesNotMatch(aura("add", ADDED.join(","), "--dir", complete), /Styles absents/)
})

it("liste les composants et les hooks, pas les fichiers internes", () => {
  const output = aura("list")
  assert.match(output, /FormSheet/)
  assert.match(output, /usePolling/)
  assert.doesNotMatch(output, /backStack|wakeLock\b/)
})
