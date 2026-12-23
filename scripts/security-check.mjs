#!/usr/bin/env node
/**
 * Garde-fou sécurité Aura — zéro dépendance.
 *
 *   node scripts/security-check.mjs
 *   node scripts/security-check.mjs --strict   # les avertissements échouent aussi
 *   node scripts/security-check.mjs --json
 *
 * Trois familles de contrôles :
 *   1. secrets oubliés dans le dépôt (clés, tokens, mots de passe, .env suivi) ;
 *   2. motifs à risque dans le code (HTML injecté, eval, SQL concaténé, CORS *) ;
 *   3. invariants du dépôt (.gitignore, scripts npm de sécurité).
 *
 * Le script ne remplace pas un vrai scanner (gitleaks, CodeQL) : il attrape les
 * erreurs classiques avant le commit, sans installer quoi que ce soit.
 */

import { execFileSync } from "node:child_process"
import { readdir, readFile, stat } from "node:fs/promises"
import path from "node:path"

const ROOT = process.cwd()
const SELF = path.normalize("scripts/security-check.mjs")
const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "dev-dist",
  "coverage",
  ".next",
  ".nuxt",
  ".output",
  ".vercel",
  ".netlify",
  "mockups",
])
const TEXT_EXTENSIONS = new Set([
  ".cjs",
  ".css",
  ".env",
  ".html",
  ".js",
  ".json",
  ".jsx",
  ".md",
  ".mjs",
  ".mts",
  ".sql",
  ".svg",
  ".ts",
  ".tsx",
  ".txt",
  ".yaml",
  ".yml",
])
const MAX_FILE_BYTES = 512 * 1024
const TEST_DIR = /(?:^|[\\/])(?:test|tests|__tests__)[\\/]/i
const TEST_NAME = /\.(?:test|spec)\.[cm]?[jt]sx?$/i

const args = new Set(process.argv.slice(2))
const STRICT = args.has("--strict")
const JSON_OUT = args.has("--json")

const findings = []

function report(level, file, line, rule, message) {
  findings.push({ level, file, line, rule, message })
}

function isTestFile(file) {
  return TEST_DIR.test(file) || TEST_NAME.test(file)
}

function isIgnoredFile(file) {
  const normalized = path.normalize(file)
  if (normalized === SELF) return true
  const base = path.basename(normalized)
  return (
    base === ".env.example" ||
    base === ".env.sample" ||
    base.endsWith(".lock") ||
    base.endsWith(".min.js") ||
    base.endsWith(".map")
  )
}

async function walk(dir, out = []) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      await walk(full, out)
      continue
    }
    if (!entry.isFile()) continue
    const relative = path.relative(ROOT, full)
    if (isIgnoredFile(relative)) continue
    const extension = path.extname(entry.name).toLowerCase()
    if (!TEXT_EXTENSIONS.has(extension) && !entry.name.startsWith(".env")) {
      continue
    }
    out.push(relative)
  }
  return out
}

function gitFiles() {
  try {
    return execFileSync("git", ["ls-files", "-z"], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .split("\0")
      .filter(Boolean)
  } catch {
    return []
  }
}

// ---------------------------------------------------------------------------
// 1. Secrets
// ---------------------------------------------------------------------------

const PLACEHOLDER =
  /^(?:change[-_]?me|your[-_]?|example|placeholder|dummy|fake|test|local|todo|xxx+|\$\{.*\}|<.*>|\.\.\.|""|'')/i

const SECRET_RULES = [
  {
    rule: "private-key",
    level: "error",
    re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/,
    message: "clé privée en clair dans le dépôt",
  },
  {
    rule: "aws-access-key",
    level: "error",
    re: /\bAKIA[0-9A-Z]{16}\b/,
    message: "clé d'accès AWS",
  },
  {
    rule: "github-token",
    level: "error",
    re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})\b/,
    message: "token GitHub",
  },
  {
    rule: "stripe-live-key",
    level: "error",
    re: /\bsk_live_[0-9A-Za-z]{20,}\b/,
    message: "clé Stripe de production",
  },
  {
    rule: "resend-key",
    level: "error",
    re: /\bre_[A-Za-z0-9]{20,}\b/,
    message: "clé API Resend",
  },
  {
    rule: "google-api-key",
    level: "error",
    re: /\bAIza[0-9A-Za-z_-]{35}\b/,
    message: "clé API Google",
  },
  {
    rule: "slack-token",
    level: "error",
    re: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/,
    message: "token Slack",
  },
  {
    rule: "vapid-private-key",
    level: "error",
    re: /\bVAPID_PRIVATE_KEY\s*[:=]\s*["']?[A-Za-z0-9_-]{20,}/,
    message: "clé privée VAPID",
  },
  {
    rule: "jwt",
    level: "warn",
    re: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
    message: "JWT en clair (session, token de service ?)",
  },
  {
    rule: "generic-secret",
    level: "error",
    re: /\b(?:api[_-]?key|secret|token|password|passwd|private[_-]?key)\b\s*[:=]\s*["']([^"'\s]{12,})["']/i,
    message: "secret assigné en clair",
  },
]

function looksLikePlaceholder(value) {
  return PLACEHOLDER.test(String(value).trim())
}

const files = await walk(ROOT)

for (const file of files) {
  let content
  try {
    const info = await stat(path.join(ROOT, file))
    if (info.size > MAX_FILE_BYTES) continue
    content = await readFile(path.join(ROOT, file), "utf8")
  } catch {
    continue
  }
  if (content.includes("\0")) continue

  const lines = content.split(/\r?\n/)
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (!line || line.length > 5000) continue
    if (line.includes("security-ok")) continue

    for (const rule of SECRET_RULES) {
      const match = line.match(rule.re)
      if (!match) continue
      if (rule.rule === "generic-secret" && (isTestFile(file) || looksLikePlaceholder(match[1]))) {
        continue
      }
      report(rule.level, file, index + 1, rule.rule, rule.message)
    }
  }
}

// Fichiers .env suivis par git (même vides).
for (const file of gitFiles()) {
  const base = path.basename(file)
  if (
    (base === ".env" || base.startsWith(".env.")) &&
    base !== ".env.example" &&
    base !== ".env.sample"
  ) {
    report("error", file, null, "tracked-env", "fichier d'environnement suivi par git")
  }
}

// ---------------------------------------------------------------------------
// 2. Motifs à risque
// ---------------------------------------------------------------------------

const CODE_RULES = [
  {
    rule: "dangerous-html",
    level: "error",
    re: /\bdangerouslySetInnerHTML\b/,
    message: "HTML injecté sans sanitizer (XSS)",
  },
  {
    rule: "innerHTML",
    level: "error",
    re: /\.(?:inner|outer)HTML\s*=/,
    message: "écriture HTML directe (XSS)",
  },
  {
    rule: "eval",
    level: "error",
    re: /\beval\s*\(|\bnew\s+Function\s*\(/,
    message: "exécution de code dynamique",
  },
  {
    rule: "document-write",
    level: "error",
    re: /\bdocument\.write\s*\(/,
    message: "document.write (XSS / performance)",
  },
  {
    rule: "open-redirect",
    level: "warn",
    re: /\b(?:window\.location|location\.href)\s*=\s*(?!["'`]\/)/,
    message: "redirection depuis une valeur non validée (open redirect)",
  },
  {
    rule: "sql-interpolation",
    level: "warn",
    re: /(?:SELECT|INSERT|UPDATE|DELETE|WHERE)\b[^`"';\n]*\$\{/i,
    message: "SQL construit par interpolation (injection)",
  },
  {
    rule: "cors-wildcard",
    level: "error",
    re: /(?:origin|Access-Control-Allow-Origin)\s*[:=]\s*["'`]\*["'`]/,
    message: "CORS ouvert à toutes les origines",
  },
  {
    rule: "target-blank",
    level: "warn",
    re: /target\s*=\s*["']_blank["'](?![^>]*\brel=)/,
    message: "target=_blank sans rel=noopener",
  },
]

const SQL_ALLOWLIST = /(?:sqlite|schema|migration|security-check)/i

for (const file of files) {
  if (!/\.(?:[cm]?[jt]sx?|html|vue|svelte)$/i.test(file)) continue
  let content
  try {
    const info = await stat(path.join(ROOT, file))
    if (info.size > MAX_FILE_BYTES) continue
    content = await readFile(path.join(ROOT, file), "utf8")
  } catch {
    continue
  }

  const lines = content.split(/\r?\n/)
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (!line) continue
    if (line.includes("security-ok")) continue
    for (const rule of CODE_RULES) {
      if (!rule.re.test(line)) continue
      if (rule.rule === "sql-interpolation" && SQL_ALLOWLIST.test(file)) continue
      report(rule.level, file, index + 1, rule.rule, rule.message)
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Invariants du dépôt
// ---------------------------------------------------------------------------

async function readIfExists(relative) {
  try {
    return await readFile(path.join(ROOT, relative), "utf8")
  } catch {
    return null
  }
}

const gitignore = (await readIfExists(".gitignore")) ?? ""
const requiredIgnores = [
  [".env", /^\.env$/m],
  ["*.pem", /^\*\.pem$/m],
  ["*.key", /^\*\.key$/m],
  ["*.db", /^\*\.db$/m],
]
for (const [label, re] of requiredIgnores) {
  if (!re.test(gitignore)) {
    report("error", ".gitignore", null, "gitignore", `motif manquant : ${label}`)
  }
}

const pkgRaw = await readIfExists("package.json")
if (pkgRaw) {
  let pkg = null
  try {
    pkg = JSON.parse(pkgRaw)
  } catch {
    report("error", "package.json", null, "package-json", "JSON invalide")
  }
  const scripts = pkg?.scripts ?? {}
  for (const name of ["security", "security:strict"]) {
    if (!scripts[name]) {
      report(
        "warn",
        "package.json",
        null,
        "missing-script",
        `script npm manquant : ${name}`,
      )
    }
  }
}

// ---------------------------------------------------------------------------
// Rapport
// ---------------------------------------------------------------------------

const errors = findings.filter((finding) => finding.level === "error")
const warnings = findings.filter((finding) => finding.level === "warn")

if (JSON_OUT) {
  process.stdout.write(
    `${JSON.stringify({ errors, warnings, ok: errors.length === 0 }, null, 2)}\n`,
  )
} else {
  const format = (finding) =>
    `  ${finding.level === "error" ? "✖" : "▲"} ${finding.file}${
      finding.line ? `:${finding.line}` : ""
    }  ${finding.message}  [${finding.rule}]`

  if (findings.length === 0) {
    process.stdout.write("\n  ✔ Aucun secret ni motif à risque détecté.\n\n")
  } else {
    process.stdout.write("\n  Sécurité Aura\n\n")
    for (const finding of [...errors, ...warnings]) {
      process.stdout.write(`${format(finding)}\n`)
    }
    process.stdout.write(
      `\n  ${errors.length} erreur(s), ${warnings.length} avertissement(s)\n\n`,
    )
  }
}

const failed = errors.length > 0 || (STRICT && warnings.length > 0)
process.exitCode = failed ? 1 : 0
