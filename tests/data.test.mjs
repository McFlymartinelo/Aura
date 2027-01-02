import assert from "node:assert/strict"
import { it } from "node:test"
import { barPath, labelStep, linePath, niceScale } from "../kit/react/chartMath.ts"
import {
  activeFilters, highlightParts, matchesFilters, matchesQuery, toggleFilter,
} from "../kit/react/filters.ts"
import {
  addDays, addMonths, dayLevel, formatDay, localDay, monthDays, pickRange, rangeLength, shiftMonth,
} from "../kit/react/month.ts"
import { sortRows } from "../kit/react/sort.ts"
import { swipeOffset, swipeRest } from "../kit/react/swipe.ts"
import { placeTourCard } from "../kit/react/tourPlace.ts"

it("échelle : graduations rondes qui contiennent les valeurs", () => {
  assert.deepEqual(niceScale([184, 442], true).ticks, [0, 200, 400, 600])
  assert.deepEqual(niceScale([5.2, 6.2]).ticks, [5, 5.5, 6, 6.5])
  assert.deepEqual(niceScale([0.1, 0.3], true).ticks, [0, 0.1, 0.2, 0.3])
  for (const [values, zero] of [[[], true], [[], false], [[0], true], [[7], false], [[-7], true], [[-5, 12], true], [[1e9, 3e9], false], [[1e-6], true]]) {
    const { min, max, ticks } = niceScale(values, zero)
    assert.ok(max > min && ticks.length <= 6, JSON.stringify(values))
    assert.ok(values.every((v) => v >= min && v <= max), JSON.stringify(values))
    if (zero) assert.ok(ticks.includes(0), JSON.stringify(values))
  }
})

it("tracés : une valeur absente coupe la ligne, une barre nulle reste plate", () => {
  const same = (n) => n
  assert.equal(linePath([1, 2, null, 4], same, same), "M0 1L1 2M3 4")
  assert.equal(linePath([null], same, same), "")
  assert.doesNotMatch(barPath(10, 8, 100, 100), /NaN/)
  assert.match(barPath(10, 8, 100, 50), /^M6 100V54/)
  assert.match(barPath(10, 8, 100, 150), /^M6 100V146/)
  assert.equal(labelStep(["janv.", "févr."], 60), 1)
  assert.equal(labelStep(["janv.", "févr."], 25), 2)
})

it("mois : années bissextiles, lundi en premier, changement d'année", () => {
  assert.equal(monthDays("2028-02").days.length, 29)
  assert.equal(monthDays("2027-02").days.length, 28)
  assert.deepEqual([monthDays("2026-12").lead, monthDays("2027-02").lead, monthDays("2026-11").lead], [1, 0, 6])
  assert.equal(addMonths("2026-12", 1), "2027-01")
  assert.equal(addMonths("2027-01", -1), "2026-12")
  assert.equal(addDays("2026-12-31", 1), "2027-01-01")
  assert.equal(shiftMonth("2027-01-31", 1), "2027-02-28")
  // Passage à l'heure d'été en France : la journée fait 23 h.
  assert.equal(rangeLength({ from: "2027-03-27", to: "2027-03-29" }), 3)
  assert.equal(localDay(new Date(2027, 0, 2, 0, 5)), "2027-01-02")
  assert.equal(formatDay("2027-01-02"), "2 janvier 2027")
})

it("période : deux appuis dans n'importe quel ordre, le troisième recommence", () => {
  const first = pickRange(null, "2026-12-10")
  assert.deepEqual(first, { from: "2026-12-10", to: null })
  const done = pickRange(first, "2026-12-05")
  assert.deepEqual(done, { from: "2026-12-05", to: "2026-12-10" })
  assert.deepEqual(pickRange(done, "2026-12-20"), { from: "2026-12-20", to: null })
  assert.equal(rangeLength(pickRange(first, "2026-12-10")), 1)
  assert.deepEqual([undefined, 0, 5, 20, 99, 500].map((v) => dayLevel(v, [20, 100])), [0, 0, 1, 2, 2, 3])
})

it("recherche : sans accents, tous les mots, surlignage fidèle au texte", () => {
  assert.ok(matchesQuery("peage a10", ["Péage", "Autoroute A10"]))
  assert.ok(matchesQuery("  ", ["x"]))
  assert.ok(!matchesQuery("peage nord", ["Péage", "Autoroute A10"]))
  const marked = (text, query) => highlightParts(text, query).filter((p) => p.match).map((p) => p.text)
  assert.deepEqual(marked("Le Péage", "peage"), ["Péage"])
  assert.equal(marked("Le Pe\u0301age ici", "peage").join("+"), "Pe\u0301age")
  assert.deepEqual(marked("🚗 İzmir péage", "peage"), ["péage"])
  assert.deepEqual(marked("a.b", "."), ["."])
  for (const text of ["Le Pe\u0301age", "🚗 İzmir", "", "œuvre"]) {
    assert.equal(highlightParts(text, "e").map((p) => p.text).join(""), text)
  }
})

it("filtres : « ou » dans un groupe, « et » entre les groupes", () => {
  const cat = { id: "cat", label: "Catégorie", options: [{ value: "a", label: "A" }, { value: "b", label: "B" }] }
  const month = { id: "month", label: "Mois", single: true, options: [{ value: "11", label: "Nov." }, { value: "12", label: "Déc." }] }
  let values = toggleFilter(toggleFilter({}, cat, "b"), cat, "a")
  values = toggleFilter(toggleFilter(values, month, "11"), month, "12")
  assert.deepEqual(values, { cat: ["b", "a"], month: ["12"] })
  assert.ok(matchesFilters(values, { cat: "a", month: "12" }))
  assert.ok(matchesFilters(values, { cat: ["z", "b"], month: "12" }))
  assert.ok(!matchesFilters(values, { cat: "a", month: "11" }))
  assert.ok(!matchesFilters(values, { cat: "a" }))
  assert.deepEqual(activeFilters([cat, month], values).map((f) => f.label), ["A", "B", "Déc."])
  assert.deepEqual(toggleFilter(values, month, "12").month, [])
})

it("tri : valeurs absentes à la fin dans les deux sens, source intacte", () => {
  const rows = ["b", null, "É", "a10", "a9"]
  const same = (v) => v
  assert.deepEqual(sortRows(rows, same, "asc"), ["a9", "a10", "b", "É", null])
  assert.deepEqual(sortRows(rows, same, "desc"), ["É", "b", "a10", "a9", null])
  assert.deepEqual(rows[0], "b")
  assert.deepEqual(sortRows([10, 9, -1], same, "asc"), [-1, 9, 10])
})

it("glissement : borné, et il faut un vrai geste pour ouvrir ou fermer", () => {
  assert.equal(swipeOffset(0, 50, 168), 0)
  assert.ok(Math.abs(swipeOffset(0, -900, 100) + 110) < 1e-9)
  assert.deepEqual([swipeRest(-20, 0, 100), swipeRest(-40, 0, 100)], [0, -100])
  assert.deepEqual([swipeRest(-90, -100, 100), swipeRest(-60, -100, 100)], [-100, 0])
})

it("visite : la bulle reste à l'écran", () => {
  const card = { width: 300, height: 150 }
  const view = { width: 375, height: 700 }
  assert.deepEqual(placeTourCard({ top: 80, left: 16, width: 343, height: 100 }, card, view), { top: 196, left: 37.5 })
  assert.equal(placeTourCard({ top: 620, left: 0, width: 375, height: 60 }, card, view).top, 454)
  assert.equal(placeTourCard({ top: 20, left: 0, width: 375, height: 660 }, card, view).top, 534)
  assert.equal(placeTourCard({ top: 80, left: 350, width: 20, height: 20 }, card, view).left, 59)
})
