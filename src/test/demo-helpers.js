import { createDemoAuthApi } from '../services/demo/auth.js'
import { loadDb, saveDb, resetDb } from '../services/demo/db.js'

export { resetDb, loadDb, saveDb }

export async function signInAs(role) {
  const auth = createDemoAuthApi()
  return auth.signIn(`${role}@demo.test`, 'Demo1234!')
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
