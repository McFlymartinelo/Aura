import assert from "node:assert/strict"
import { it } from "node:test"
import { clampNumber, parseNumber, stepNumber } from "../kit/react/number.ts"

it("lit un nombre écrit à la française", () => {
  for (const [text, expected] of [
    ["57,5", 57.5], ["57.5", 57.5], ["1 200", 1200], ["1\u202f200,25", 1200.25],
    [" -3 ", -3], [",5", 0.5], ["0", 0],
    ["57,", null], ["", null], ["-", null], ["abc", null], ["1e5", null], ["1,2,3", null],
  ]) assert.equal(parseNumber(text), expected, JSON.stringify(text))
})

it("avance sans erreur d'arrondi et reste dans les bornes", () => {
  assert.equal(stepNumber(0.1, 0.2), 0.3)
  assert.equal(stepNumber(57.5, -2.5), 55)
  assert.equal(stepNumber(1e-7, 1e-7), 2e-7)
  assert.equal(stepNumber(9, 5, 0, 10), 10)
  assert.equal(stepNumber(1, -5, 0, 10), 0)
  assert.equal(clampNumber(5, 10, 50), 10)
  assert.equal(clampNumber(5), 5)
})
