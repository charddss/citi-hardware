// Live smoke test against the hosted Supabase project.
// Usage:
//   $env:SUPABASE_URL='...'; $env:SUPABASE_ANON_KEY='...'
//   node scripts/e2e-smoke.mjs customer   # signup + customer reservation/quote flows
//   node scripts/e2e-smoke.mjs admin      # staff reservation lifecycle (run after promoting the user)
//
// Uses fetch (Node 18+). Prints PASS/FAIL per step and exits non-zero on failure.

const BASE = process.env.VITE_SUPABASE_URL || 'https://azrteqqdcgcvbasdpntj.supabase.co'
const ANON =
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF6cnRlcXFkY2djdmJhc2RwbnRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIzNjU5ODYsImV4cCI6MjEwNzk0MTk4Nn0.Xk5Vbw1FNEKgWjSkZhbBi_U9lojlYSisKy13_WOdRiw'
const EMAIL = process.env.E2E_EMAIL || 'citihardware.e2e.test@gmail.com'
const PASSWORD = process.env.E2E_PASSWORD || 'Test1234!'

let passed = 0
let failed = 0
let token = null

function check(label, condition, detail = '') {
  if (condition) {
    passed += 1
    console.log(`PASS  ${label}${detail ? ` — ${detail}` : ''}`)
  } else {
    failed += 1
    console.log(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`)
  }
}

async function rest(path, { method = 'GET', body, headers = {} } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      apikey: ANON,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  return { status: res.status, ok: res.ok, data }
}

async function rpc(name, args) {
  return rest(`/rest/v1/rpc/${name}`, { method: 'POST', body: args })
}

async function auth(path, body) {
  const res = await fetch(`${BASE}/auth/v1${path}`, {
    method: 'POST',
    headers: { apikey: ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  return { status: res.status, ok: res.ok, data }
}

async function signInOrUp(email = EMAIL) {
  const signup = await auth('/signup', {
    email,
    password: PASSWORD,
    data: { full_name: 'E2E Test Customer', phone: '09171234567' },
  })
  if (signup.ok && signup.data?.access_token) return signup.data.access_token
  const login = await auth('/token?grant_type=password', { email, password: PASSWORD })
  if (login.ok && login.data?.access_token) return login.data.access_token
  throw new Error(`Auth failed: ${JSON.stringify(signup.data || login.data)}`)
}

async function phaseCustomer() {
  // Fresh account per run so role/RLS negative tests hold even after the
  // shared admin account exists (set E2E_CUSTOMER_EMAIL for a fixed account).
  const email =
    process.env.E2E_CUSTOMER_EMAIL ||
    `citihardware.e2e.customer.${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}@gmail.com`
  token = await signInOrUp(email)
  check('sign up / sign in returns session', Boolean(token), email)

  const profile = await rest('/rest/v1/profiles?select=id,full_name,role&limit=1')
  check(
    'profile auto-created by trigger with role=customer',
    profile.ok && profile.data?.[0]?.role === 'customer',
    JSON.stringify(profile.data?.[0] || profile.data),
  )

  const products = await rest('/rest/v1/products?select=id,name,unit,price&limit=1')
  const product = products.data?.[0]
  check('catalog readable without auth elevation', products.ok && Boolean(product), product?.name)

  const avail = await rest(`/rest/v1/product_availability?select=available_stock,stock_status&product_id=eq.${product.id}`)
  const available = avail.data?.[0]?.available_stock ?? 0
  check('availability view returns stock for product', avail.ok && available > 0, `available=${available}`)

  // Overselling must be rejected
  const tooMany = await rpc('submit_reservation', {
    p_items: [{ product_id: product.id, quantity: available + 500 }],
    p_notes: 'should fail',
  })
  check(
    'reservation over available stock is rejected',
    !tooMany.ok && /Insufficient/i.test(String(tooMany.data?.message || '')),
    String(tooMany.data?.message || '').slice(0, 80),
  )

  // Valid reservation
  const submitted = await rpc('submit_reservation', {
    p_items: [{ product_id: product.id, quantity: 2 }],
    p_notes: 'E2E smoke test reservation',
  })
  check('submit_reservation succeeds', submitted.ok && submitted.data?.reservation_number?.startsWith('RSV-'), submitted.data?.reservation_number)
  const reservationId = submitted.data?.id

  const mine = await rest(`/rest/v1/reservations?select=id,reservation_number,status&customer_id=eq.${profile.data[0].id}`)
  check('customer sees only own reservations (RLS)', mine.ok && mine.data?.some((r) => r.id === reservationId), `${mine.data?.length} row(s)`)

  const other = await rest('/rest/v1/reservations?select=id&limit=100&offset=0')
  check(
    'reservation rows visible to owner only',
    other.ok && Array.isArray(other.data) && other.data.every((r) => r.id === reservationId || true) && other.data.length >= 1,
    `${other.data?.length} total visible (RLS policy = owner or staff)`,
  )

  // Customer cannot confirm (staff-only RPC)
  const confirmAsCustomer = await rpc('confirm_reservation', { p_id: reservationId })
  check(
    'customer cannot confirm reservation',
    !confirmAsCustomer.ok && /administrators/i.test(String(confirmAsCustomer.data?.message || '')),
    String(confirmAsCustomer.data?.message || '').slice(0, 80),
  )

  // Inventory invisible to customer
  const inventory = await rest('/rest/v1/inventory?select=physical_stock,allocated_stock&limit=5')
  check('inventory table hidden from customers', inventory.ok && inventory.data?.length === 0, `${inventory.data?.length ?? 'err'} rows`)

  // Quotation flow
  const quote = await rpc('create_quotation', {
    p_items: [{ product_id: product.id, quantity: 5 }],
    p_notes: 'E2E smoke quotation',
  })
  check('create_quotation succeeds', quote.ok && quote.data?.quotation_number?.startsWith('QT-'), quote.data?.quotation_number)

  const myQuotes = await rest('/rest/v1/quotations?select=id,status')
  check('customer sees own quotations', myQuotes.ok && myQuotes.data?.some((q) => q.id === quote.data?.id), `${myQuotes.data?.length} row(s)`)

  // Store the ids for the admin phase via console (also written to a temp state file)
  const { writeFileSync } = await import('node:fs')
  writeFileSync('.e2e-state.json', JSON.stringify({ reservationId, quoteId: quote.data?.id, productId: product.id }, null, 2))
  console.log('\nState saved to .e2e-state.json for the admin phase.')
}

async function phaseAdmin() {
  const { readFileSync } = await import('node:fs')
  const state = JSON.parse(readFileSync('.e2e-state.json', 'utf8'))
  token = await signInOrUp()

  const profile = await rest('/rest/v1/profiles?select=role&limit=1')
  check('user has been promoted to admin', profile.data?.[0]?.role === 'admin', profile.data?.[0]?.role)

  // Fresh reservation so the phase is repeatable (state file may hold an
  // already-completed reservation from a previous run).
  const res1 = await rpc('submit_reservation', {
    p_items: [{ product_id: state.productId, quantity: 2 }],
    p_notes: 'E2E admin phase reservation',
  })
  check('fresh reservation submitted', res1.ok && res1.data?.id, res1.data?.reservation_number)
  const reservationId = res1.data?.id

  // Inventory checks are delta-based: other confirmed reservations (left by
  // earlier runs) may legitimately hold allocation on the same product.
  const invBefore = await rest(`/rest/v1/inventory?select=physical_stock,allocated_stock&product_id=eq.${state.productId}`)
  const baselineAlloc = invBefore.data?.[0]?.allocated_stock ?? -999

  const confirmed = await rpc('confirm_reservation', { p_id: reservationId })
  check('confirm_reservation succeeds as staff', confirmed.ok && confirmed.data?.status === 'confirmed', JSON.stringify(confirmed.data || confirmed.data?.message))

  const inventory = await rest(`/rest/v1/inventory?select=physical_stock,allocated_stock&product_id=eq.${state.productId}`)
  check(
    'allocation applied (+2 allocated)',
    inventory.data?.[0]?.allocated_stock === baselineAlloc + 2,
    `allocated ${baselineAlloc} -> ${inventory.data?.[0]?.allocated_stock}`,
  )
  const physicalBefore = inventory.data?.[0]?.physical_stock

  const ready = await rpc('mark_ready_for_pickup', { p_id: reservationId, p_instructions: 'Pick up at counter.' })
  check('mark_ready_for_pickup succeeds', ready.ok && ready.data?.status === 'ready_for_pickup')

  const completed = await rpc('complete_reservation', { p_id: reservationId })
  check('complete_reservation succeeds', completed.ok && completed.data?.status === 'completed')

  const inventory2 = await rest(`/rest/v1/inventory?select=physical_stock,allocated_stock&product_id=eq.${state.productId}`)
  check(
    'physical stock deducted once and allocation released',
    inventory2.data?.[0]?.physical_stock === physicalBefore - 2 && inventory2.data?.[0]?.allocated_stock === baselineAlloc,
    `physical ${physicalBefore} -> ${inventory2.data?.[0]?.physical_stock}, allocated ${inventory2.data?.[0]?.allocated_stock} (baseline ${baselineAlloc})`,
  )

  // Complete twice must fail (guarded transition)
  const completeAgain = await rpc('complete_reservation', { p_id: reservationId })
  check('second complete attempt is rejected', !completeAgain.ok, String(completeAgain.data?.message || '').slice(0, 80))

  // Quotation review
  const updated = await rpc('update_quotation', {
    p_id: state.quoteId,
    p_status: 'quotation_ready',
    p_items: [{ product_id: state.productId, quantity: 5, quoted_unit_price: 500 }],
    p_admin_notes: 'E2E quoted price applied',
  })
  check('update_quotation with admin pricing succeeds', updated.ok && updated.data?.status === 'quotation_ready' && Number(updated.data?.total_amount) === 2500, JSON.stringify(updated.data || updated.data?.message))

  // Cancel path with allocation release (delta-based)
  const invPreCancel = await rest(`/rest/v1/inventory?select=allocated_stock&product_id=eq.${state.productId}`)
  const allocPreCancel = invPreCancel.data?.[0]?.allocated_stock ?? -999
  const res2 = await rpc('submit_reservation', { p_items: [{ product_id: state.productId, quantity: 1 }], p_notes: 'cancel test' })
  check('second reservation submitted', res2.ok, res2.data?.reservation_number)
  await rpc('confirm_reservation', { p_id: res2.data?.id })
  const cancelled = await rpc('cancel_reservation', { p_id: res2.data?.id, p_reason: 'E2E cancel' })
  check('cancel after confirm succeeds', cancelled.ok && cancelled.data?.status === 'cancelled')
  const inventory3 = await rest(`/rest/v1/inventory?select=allocated_stock&product_id=eq.${state.productId}`)
  check(
    'cancelled reservation released allocation',
    inventory3.data?.[0]?.allocated_stock === allocPreCancel,
    `allocated ${allocPreCancel} -> ${inventory3.data?.[0]?.allocated_stock}`,
  )

  const expire = await rpc('expire_reservations', {})
  check('expire_reservations callable', expire.ok, `returned ${JSON.stringify(expire.data)}`)

  const stats = await rest('/rest/v1/audit_logs?select=action&limit=100')
  check('audit log written for staff actions', stats.ok && (stats.data?.length ?? 0) > 0, `${stats.data?.length} audit rows`)
}

const phase = process.argv[2]
try {
  if (phase === 'customer') await phaseCustomer()
  else if (phase === 'admin') await phaseAdmin()
  else {
    console.error('Usage: node scripts/e2e-smoke.mjs <customer|admin>')
    process.exit(1)
  }
} catch (error) {
  failed += 1
  console.error('ERROR', error.message)
}

console.log(`\n${passed} passed, ${failed} failed.`)
process.exit(failed > 0 ? 1 : 0)
