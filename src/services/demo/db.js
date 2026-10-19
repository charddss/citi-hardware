const DB_KEY = 'citihardware_demo_db_v1'

export const DEMO_ACCOUNTS = [
  {
    email: 'admin@demo.test',
    password: 'Demo1234!',
    full_name: 'Demo Administrator',
    phone: '09170000001',
    role: 'admin',
  },
  {
    email: 'staff@demo.test',
    password: 'Demo1234!',
    full_name: 'Demo Staff',
    phone: '09170000002',
    role: 'staff',
  },
  {
    email: 'customer@demo.test',
    password: 'Demo1234!',
    full_name: 'Demo Customer',
    phone: '09170000003',
    role: 'customer',
  },
]

export const DEFAULT_SETTINGS = {
  reservation_expiration_hours: '48',
  default_low_stock_threshold: '5',
  store_name: 'CitiHardware Iligan - Tibanga',
  store_address: 'Poblacion, Tibanga, Iligan City, Philippines (placeholder - confirm with management)',
  store_phone: '+63 9XX XXX XXXX (placeholder)',
  store_hours: 'Mon-Sat 8:00 AM - 6:00 PM (placeholder)',
  store_latitude: '',
  store_longitude: '',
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

function seedProfiles(db) {
  DEMO_ACCOUNTS.forEach((acc) => {
    if (db.profiles.some((p) => p.email === acc.email)) return
    db.profiles.push({
      id: `demo-user-${acc.role}`,
      email: acc.email,
      password: acc.password,
      full_name: acc.full_name,
      phone: acc.phone,
      role: acc.role,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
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
  seedProfiles(db)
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
