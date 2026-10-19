import { createDemoAuthApi } from '../services/demo/auth.js'
import { loadDb, saveDb, resetDb } from '../services/demo/db.js'

export { resetDb, loadDb, saveDb }

const TEST_PASSWORD = 'Test1234!'

export async function signInAs(role) {
  const auth = createDemoAuthApi()
  const email = `test-${role}@example.test`
  try {
    await auth.signIn(email, TEST_PASSWORD)
  } catch {
    // No seeded accounts exist anymore - register on the fly.
    await auth.signUp({
      fullName: `Test ${role}`,
      email,
      password: TEST_PASSWORD,
      phone: '09170000000',
      role,
      accessCode: role === 'customer' ? '' : 'CITIHARD2026',
    })
  }
  return auth.getSession()
}

export async function signOut() {
  const auth = createDemoAuthApi()
  await auth.signOut()
}

export async function pickProduct() {
  const { createDemoCatalogApi } = await import('../services/demo/catalog.js')
  const catalog = createDemoCatalogApi()
  const { items } = await catalog.listProducts({ pageSize: 100, sort: 'price_asc' })
  return items.find((p) => p.available_stock > 5) || items[0]
}
