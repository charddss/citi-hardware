// Applies SQL files to a hosted Supabase project via the Management API.
// Usage:
//   $env:SUPABASE_MANAGEMENT_TOKEN='sbp_...'
//   node scripts/apply-remote-sql.mjs                # all migrations in order
//   node scripts/apply-remote-sql.mjs supabase/setup.sql   # single file
//
// The token needs the "Run queries" / database write capability.
// Never commit the token; pass it via environment variable only.

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const PROJECT_REF = 'azrteqqdcgcvbasdpntj'
const TOKEN = process.env.SUPABASE_MANAGEMENT_TOKEN

if (!TOKEN) {
  console.error('Set SUPABASE_MANAGEMENT_TOKEN (sbp_...) in your environment first.')
  process.exit(1)
}

const arg = process.argv[2]
let files
if (arg) {
  files = [join(root, arg)]
} else {
  const dir = join(root, 'supabase', 'migrations')
  files = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => join(dir, f))
}

async function runSql(sql, label) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: sql }),
  })
  const text = await res.text()
  if (!res.ok) {
    console.error(`FAILED ${label} (HTTP ${res.status}):\n${text}\n`)
    return false
  }
  console.log(`OK ${label}`)
  return true
}

let ok = 0
let failed = 0
for (const file of files) {
  if (!existsSync(file)) {
    console.error(`Missing file: ${file}`)
    process.exit(1)
  }
  const sql = readFileSync(file, 'utf8')
  const label = file.split(/[\\/]/).slice(-1)[0]
  // Sequential by design: statements must run in order.
  const success = await runSql(sql, label)
  if (success) ok += 1
  else failed += 1
}

console.log(`\nDone: ${ok} succeeded, ${failed} failed.`)
process.exit(failed > 0 ? 1 : 0)
