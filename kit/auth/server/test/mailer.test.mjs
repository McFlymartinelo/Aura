import assert from "node:assert/strict"
import test from "node:test"
import { createBrevoMailer } from "../index.mjs"

const SENDER = { apiKey: "brevo-test", senderEmail: "noreply@example.com" }
const MESSAGE = { to: "owner@example.com", code: "123456", purpose: "login" }

test("Brevo : envoie le code avec la clé et l'expéditeur", async () => {
  let call
  const mailer = createBrevoMailer({
    ...SENDER,
    appName: "Mon App",
    fetch: async (url, options) => {
      call = { url, options }
      return { ok: true, status: 202 }
    },
  })
  await mailer.sendOtp(MESSAGE)

  assert.equal(call.url, "https://api.brevo.com/v3/smtp/email")
  assert.equal(call.options.method, "POST")
  assert.equal(call.options.headers["api-key"], "brevo-test")
  const body = JSON.parse(call.options.body)
  assert.deepEqual(body.sender, { name: "Mon App", email: "noreply@example.com" })
  assert.deepEqual(body.to, [{ email: "owner@example.com" }])
  assert.match(body.htmlContent, /1 2 3 4 5 6/)
  assert.match(body.textContent, /123456/)
})

test("Brevo : configuration incomplète refusée", () => {
  assert.throws(() => createBrevoMailer({ senderEmail: "a@example.com" }), /apiKey/)
  assert.throws(() => createBrevoMailer({ apiKey: "k", senderEmail: "" }), /expéditeur/)
})

test("Brevo : l'erreur ne contient pas le détail du compte", async () => {
  const mailer = createBrevoMailer({
    ...SENDER,
    fetch: async () => ({ ok: false, status: 401, text: async () => "compte 12345" }),
  })
  await assert.rejects(() => mailer.sendOtp(MESSAGE), (error) => {
    assert.match(error.message, /Brevo 401/)
    assert.doesNotMatch(error.message, /12345/)
    return true
  })
})
