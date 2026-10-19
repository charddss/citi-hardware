import { loadDb, saveDb, getSetting, getSettingInt } from './db.js'
import { withAvailability, delay } from './helpers.js'

const SORTS = {
  newest: (a, b) => new Date(b.created_at) - new Date(a.created_at),
  name: (a, b) => a.name.localeCompare(b.name),
  price_asc: (a, b) => a.price - b.price,
  price_desc: (a, b) => b.price - a.price,
}

export function createDemoCatalogApi() {
  return {
    async listCategories() {
      await delay()
      const db = loadDb()
      return db.categories.map((c) => ({
        ...c,
        product_count: db.products.filter((p) => p.category_id === c.id && p.is_active).length,
      }))
    },

    async listProducts(filters = {}) {
      await delay()
      const db = loadDb()
      const {
        q = '',
        category = '',
        brand = '',
        minPrice,
        maxPrice,
        availability = '',
        sort = 'newest',
        page = 1,
        pageSize = 12,
        featured = false,
        includeInactive = false,
      } = filters

      let items = db.products.filter((p) => includeInactive || p.is_active)
      items = items.map((p) => withAvailability(db, p))

      if (q.trim()) {
        const needle = q.trim().toLowerCase()
        items = items.filter(
          (p) =>
            p.name.toLowerCase().includes(needle) ||
            p.brand.toLowerCase().includes(needle) ||
            p.description.toLowerCase().includes(needle),
        )
      }
      if (category) items = items.filter((p) => p.category_id === category)
      if (brand) items = items.filter((p) => p.brand === brand)
      if (minPrice !== undefined && minPrice !== '' && !Number.isNaN(Number(minPrice))) {
        items = items.filter((p) => p.price >= Number(minPrice))
      }
      if (maxPrice !== undefined && maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
        items = items.filter((p) => p.price <= Number(maxPrice))
      }
      if (availability) items = items.filter((p) => p.stock_status === availability)
      if (featured) items = items.filter((p) => p.is_featured)

      items.sort(SORTS[sort] || SORTS.newest)

      const total = items.length
      const start = (page - 1) * pageSize
      return { items: items.slice(start, start + pageSize), total, page, pageSize }
    },

    async getProduct(id) {
      await delay()
      const db = loadDb()
      const product = db.products.find((p) => p.id === id && p.is_active)
      if (!product) throw new Error('Product not found.')
      return withAvailability(db, product)
    },

    async listBrands() {
      await delay()
      const db = loadDb()
      const brands = new Set(
        db.products.filter((p) => p.is_active && p.brand).map((p) => p.brand),
      )
      return [...brands].sort()
    },

    async getAvailability(productIds) {
      await delay(100)
      const db = loadDb()
      return productIds.map((id) => {
        const product = db.products.find((p) => p.id === id)
        const row = withAvailability(db, product)
        return {
          product_id: id,
          available_stock: row?.available_stock ?? 0,
          stock_status: row?.stock_status ?? 'out_of_stock',
        }
      })
    },

    async getSettings() {
      const db = loadDb()
      const keys = [
        'reservation_expiration_hours',
        'quotation_expiry_days',
        'default_low_stock_threshold',
        'store_name',
        'store_address',
        'store_phone',
        'store_hours',
        'store_latitude',
        'store_longitude',
        'promotions',
      ]
      const result = {}
      keys.forEach((key) => {
        result[key] = getSetting(db, key, '')
      })
      // Mirror the settings RLS policy: the access code is staff-only.
      const sessionProfile = db.profiles.find((p) => p.id === db.session?.userId)
      if (sessionProfile && ['admin', 'staff'].includes(sessionProfile.role)) {
        result.staff_registration_code = getSetting(db, 'staff_registration_code', '')
      } else {
        result.staff_registration_code = ''
      }
      result.reservation_expiration_hours = String(
        getSettingInt(db, 'reservation_expiration_hours', 48),
      )
      return result
    },

    async updateSettings(entries) {
      const db = loadDb()
      Object.entries(entries).forEach(([key, value]) => {
        db.settings[key] = String(value ?? '')
      })
      saveDb(db)
      return this.getSettings()
    },
  }
}
