const DB_KEY = 'citihardware_demo_db_v1'
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_SETTINGS } from '../../data/seed-data.js'

export const DEFAULT_SETTINGS = {
  reservation_expiration_hours: '48',
  default_low_stock_threshold: '5',
  staff_registration_code: 'CITIHARD2026',
  store_name: 'CitiHardware Iligan - Tibanga',
  store_address: 'CitiHardware Iligan - Tibanga, Andres Bonifacio Ave, Iligan City, 9200 Lanao del Norte',
  store_phone: '+63 9XX XXX XXXX (placeholder)',
  store_hours: 'Mon-Sat 8:00 AM - 6:00 PM (placeholder)',
  store_latitude: '8.2338621',
  store_longitude: '124.2417299',
}

function emptyDb() {
  return {
    profiles: [],
    categories: [],
    products: [],
    inventory: [],
    stock_movements: [],
    quotations: [],
    quotation_items: [],
    reservations: [],
    reservation_items: [],
    audit_logs: [],
    settings: { ...DEFAULT_SETTINGS },
    session: null,
    _seq: 1,
  }
}

export function getSetting(db, key, fallback = '') {
  return db.settings?.[key] ?? fallback
}

export function getSettingInt(db, key, fallback) {
  const raw = getSetting(db, key, '')
  const n = Number.parseInt(raw, 10)
  return Number.isFinite(n) ? n : fallback
}

function seedCatalog(db) {
  if (db.products.length > 0) return
  SEED_CATEGORIES.forEach((c, index) => {
    const id = `demo-cat-${index + 1}`
    c._id = id
    db.categories.push({ id, name: c.name, description: c.description, created_at: nowIso() })
  })
  const catByKey = new Map(SEED_CATEGORIES.map((c) => [c.key, c._id]))
  SEED_PRODUCTS.forEach((product, index) => {
    const id = `demo-product-${index + 1}`
    const createdAt = new Date(Date.now() - (SEED_PRODUCTS.length - index) * 3600_000).toISOString()
    db.products.push({
      id,
      name: product.name,
      description: product.description,
      brand: product.brand,
      category_id: catByKey.get(product.category),
      image_url: '',
      unit: product.unit,
      price: product.price,
      low_stock_threshold: product.threshold ?? 5,
      is_sample: true,
      is_featured: Boolean(product.featured),
      is_active: true,
      created_at: createdAt,
      updated_at: createdAt,
    })
    db.inventory.push({
      id: `demo-inv-${index + 1}`,
      product_id: id,
      physical_stock: product.stock,
      allocated_stock: 0,
      updated_at: createdAt,
    })
    db.stock_movements.push({
      id: `demo-mv-${index + 1}`,
      product_id: id,
      movement_type: 'stock_in',
      quantity: product.stock,
      previous_stock: 0,
      new_stock: product.stock,
      previous_allocated: 0,
      new_allocated: 0,
      reference_type: 'seed',
      reference_id: '',
      notes: 'Initial sample inventory',
      performed_by: null,
      created_at: createdAt,
    })
  })
  Object.entries(SEED_SETTINGS).forEach(([key, [value]]) => {
    db.settings[key] = value
  })
}

export function loadDb() {
  let db
  try {
    const raw = localStorage.getItem(DB_KEY)
    db = raw ? JSON.parse(raw) : emptyDb()
  } catch {
    db = emptyDb()
  }
  if (!db.categories) db = emptyDb()
  Object.entries(emptyDb()).forEach(([key, fallback]) => {
    if (db[key] === undefined) db[key] = fallback
  })
  seedCatalog(db)
  return db
}

export function saveDb(db) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db))
  } catch {
    /* storage unavailable - in-memory only */
  }
}

export function resetDb() {
  localStorage.removeItem(DB_KEY)
}

export function nextId(db, prefix) {
  db._seq = (db._seq || 1) + 1
  return `${prefix}-${db._seq}`
}

export function nowIso() {
  return new Date().toISOString()
}

export function demoSessionUserId() {
  return loadDb().session?.userId || null
}
