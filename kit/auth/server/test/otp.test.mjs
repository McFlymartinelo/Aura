import assert from "node:assert/strict"
import test from "node:test"
import { createSqliteDb } from "../adapters/sqlite.mjs"
import { resolveConfig } from "../config.mjs"
import { createOtpStore } from "../otp.mjs"

const EMAIL = "alex@example.com"
const SECRET = "aura-test-secret-0123456789-abcdefghijklmnop"

/** Base à distance simulée : chaque requête attend, comme avec PostgreSQL. */
function remote(db) {
  const pause = () => new Promise((resolve) => setImmediate(resolve))
  return {
    async get(sql, params) { await pause(); return db.get(sql, params) },
    async run(sql, params) { await pause(); return db.run(sql, params) },
  }
}

async function setup(t, wrap = remote) {
  const db = createSqliteDb({ file: ":memory:" })
  t.after(() => db.close())
  const config = resolveConfig({ secret: SECRET })
  const store = createOtpStore({ db: wrap(db), config, secret: SECRET })
  const { code } = await store.issue({ email: EMAIL, purpose: "register" })
  const verify = (value) => store.verify({ email: EMAIL, purpose: "register", code: value })
  return { db, code, wrong: code === "000000" ? "000001" : "000000", verify }
}

const count = (results, code) => results.filter((result) => result.code === code).length

test("OTP : vingt essais simultanés ne donnent que cinq comparaisons", async (t) => {
  const { code, wrong, verify } = await setup(t)
  const results = await Promise.all(Array.from({ length: 20 }, () => verify(wrong)))
  assert.equal(count(results, "otp_invalid"), 5)
  assert.equal(results.some((result) => result.ok), false)
  assert.equal((await verify(code)).ok, false)
})

test("OTP : un bon code envoyé deux fois en même temps ne sert qu'une fois", async (t) => {
  const { code, verify } = await setup(t)
  const results = await Promise.all([verify(code), verify(code)])
  assert.equal(results.filter((result) => result.ok).length, 1)
})

test("OTP : le cinquième essai peut encore réussir, pas le sixième", async (t) => {
  const { code, wrong, verify } = await setup(t)
  for (let i = 0; i < 4; i += 1) assert.equal((await verify(wrong)).code, "otp_invalid")
  assert.equal((await verify(code)).ok, true)

  const other = await setup(t)
  for (let i = 0; i < 4; i += 1) await other.verify(other.wrong)
  assert.equal((await other.verify(other.wrong)).code, "otp_attempts")
  assert.equal((await other.verify(other.code)).ok, false)
})

test("OTP : un adaptateur qui ne renvoie pas `changes` est refusé", async (t) => {
  const { code, verify } = await setup(t, (db) => ({
    get: (sql, params) => db.get(sql, params),
    run: (sql, params) => { db.run(sql, params) },
  }))
  await assert.rejects(() => verify(code), /changes/)
})
