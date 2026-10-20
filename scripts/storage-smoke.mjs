// Storage smoke test: verifies the product-images bucket (public read, admin write).
// Usage: node scripts/storage-smoke.mjs
// Env overrides: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, E2E_EMAIL, E2E_PASSWORD

const BASE = process.env.VITE_SUPABASE_URL || 'https://azrteqqdcgcvbasdpntj.supabase.co'
const ANON =
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF6cnRlcXFkY2djdmJhc2RwbnRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIzNjU5ODYsImV4cCI6MjEwNzk0MTk4Nn0.Xk5Vbw1FNEKgWjSkZhbBi_U9lojlYSisKy13_WOdRiw'
const EMAIL = process.env.E2E_EMAIL || 'citihardware.e2e.test@gmail.com'
const PASSWORD = process.env.E2E_PASSWORD || 'Test1234!'

let passed = 0
let failed = 0

function check(label, condition, detail = '') {
  if (condition) {
    passed += 1
    console.log(`PASS  ${label}${detail ? ` — ${detail}` : ''}`)
  } else {
    failed += 1
    console.log(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`)
  }
}

async function main() {
  const signin = await fetch(`${BASE}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  })
  const session = await signin.json().catch(() => null)
  check('admin sign-in', signin.ok && Boolean(session?.access_token), `status ${signin.status}`)
  if (!signin.ok) {
    console.log(JSON.stringify(session))
    process.exit(1)
  }
  const auth = { Authorization: `Bearer ${session.access_token}`, apikey: ANON }

  const path = `products/smoke-${Date.now()}.txt`
  const body = new TextEncoder().encode('citi storage smoke test')

  const upload = await fetch(`${BASE}/storage/v1/object/product-images/${path}`, {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'text/plain' },
    body,
  })
  const uploadData = await upload.json().catch(() => null)
  check('admin upload to product-images', upload.ok, `status ${upload.status}`)

  const pubRes = await fetch(
    `${BASE}/storage/v1/object/public/product-images/${path}`,
  )
  const pubText = pubRes.text ? await pubRes.text() : ''
  check('anon public read of uploaded object', pubRes.ok && pubText.includes('smoke'), `status ${pubRes.status}`)

  const del = await fetch(`${BASE}/storage/v1/object/product-images/${path}`, {
    method: 'DELETE',
    headers: auth,
  })
  check('admin delete of uploaded object', del.ok, `status ${del.status}`)

  // Anon upload must be rejected (RLS requires an admin).
  const anonUpload = await fetch(`${BASE}/storage/v1/object/product-images/anon-probe.txt`, {
    method: 'POST',
    headers: { apikey: ANON, 'Content-Type': 'text/plain', Authorization: `Bearer ${ANON}` },
    body,
  })
  check('anon upload rejected', anonUpload.status >= 400, `status ${anonUpload.status}`)

  console.log(`\n${passed} passed, ${failed} failed`)
  process.exit(failed ? 1 : 0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
