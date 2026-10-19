import { unwrap } from './helpers.js'
import { friendlyError } from '../errors.js'

const PRODUCT_SELECT = `
  id, name, description, brand, category_id, image_url, unit, price,
  low_stock_threshold, is_sample, is_featured, is_active, created_at, updated_at,
  categories ( id, name )
`

function mapProduct(row) {
  if (!row) return null
  const category = Array.isArray(row.categories) ? row.categories[0] : row.categories
  const { categories, ...rest } = row
  return { ...rest, category_name: category?.name || '' }
}

export function createSupabaseCatalogApi(supabase) {
  async function availabilityMap() {
    const rows = unwrap(
      await supabase.from('product_availability').select('product_id, available_stock, stock_status'),
    )
    return new Map(rows.map((r) => [r.product_id, r]))
  }

  return {
    async listCategories() {
      const cats = unwrap(
        await supabase.from('categories').select('id, name, description, created_at').order('name'),
      )
      const products = unwrap(await supabase.from('products').select('category_id').eq('is_active', true))
      const counts = new Map()
      products.forEach((p) => counts.set(p.category_id, (counts.get(p.category_id) || 0) + 1))
      return cats.map((c) => ({ ...c, product_count: counts.get(c.id) || 0 }))
    },

    async listProducts(filters = {}) {
      const {
        q = '',
        category = '',
        brand = '',
        minPrice,
        maxPrice,
        availability: availabilityFilter = '',
        sort = 'newest',
        page = 1,
        pageSize = 12,
        featured = false,
        includeInactive = false,
      } = filters

      let query = supabase.from('products').select(PRODUCT_SELECT, { count: 'exact' })
      if (!includeInactive) query = query.eq('is_active', true)
      if (q.trim()) {
        const needle = q.trim().replace(/[%_,()]/g, ' ')
        query = query.or(`name.ilike.%${needle}%,brand.ilike.%${needle}%,description.ilike.%${needle}%`)
      }
      if (category) query = query.eq('category_id', category)
      if (brand) query = query.eq('brand', brand)
      if (minPrice !== undefined && minPrice !== '' && !Number.isNaN(Number(minPrice))) {
        query = query.gte('price', Number(minPrice))
      }
      if (maxPrice !== undefined && maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
        query = query.lte('price', Number(maxPrice))
      }
      if (featured) query = query.eq('is_featured', true)

      const orderMap = {
        newest: { column: 'created_at', ascending: false },
        name: { column: 'name', ascending: true },
        price_asc: { column: 'price', ascending: true },
        price_desc: { column: 'price', ascending: false },
      }
      const order = orderMap[sort] || orderMap.newest
      query = query.order(order.column, { ascending: order.ascending })

      const start = (page - 1) * pageSize
      query = query.range(start, start + pageSize - 1)

      const { data, error, count } = await query
      if (error) throw new Error(friendlyError(error.message))

      const availability = await availabilityMap()
      let items = (data || []).map((row) => {
        const product = mapProduct(row)
        const avail = availability.get(product.id)
        return {
          ...product,
          available_stock: avail?.available_stock ?? 0,
          stock_status: avail?.stock_status ?? 'out_of_stock',
        }
      })
      // Availability filter is applied after loading the page slice so the
      // customer-facing status always comes from the availability view.
      if (availabilityFilter) {
        items = items.filter((p) => p.stock_status === availabilityFilter)
      }
      return { items, total: count ?? items.length, page, pageSize }
    },

    async getProduct(id) {
      const row = unwrap(
        await supabase.from('products').select(PRODUCT_SELECT).eq('id', id).maybeSingle(),
      )
      if (!row) throw new Error('Product not found.')
      const availability = await availabilityMap()
      const avail = availability.get(id)
      const product = mapProduct(row)
      return {
        ...product,
        available_stock: avail?.available_stock ?? 0,
        stock_status: avail?.stock_status ?? 'out_of_stock',
      }
    },

    async listBrands() {
      const rows = unwrap(
        await supabase.from('products').select('brand').eq('is_active', true).not('brand', 'eq', ''),
      )
      return [...new Set(rows.map((r) => r.brand))].sort()
    },

    async getAvailability(productIds) {
      if (!productIds?.length) return []
      const rows = unwrap(
        await supabase
          .from('product_availability')
          .select('product_id, available_stock, stock_status')
          .in('product_id', productIds),
      )
      return productIds.map((id) => {
        const row = rows.find((r) => r.product_id === id)
        return {
          product_id: id,
          available_stock: row?.available_stock ?? 0,
          stock_status: row?.stock_status ?? 'out_of_stock',
        }
      })
    },

    async getSettings() {
      const rows = unwrap(await supabase.from('settings').select('key, value'))
      const map = Object.fromEntries(rows.map((r) => [r.key, r.value]))
      return {
        reservation_expiration_hours: map.reservation_expiration_hours || '48',
        quotation_expiry_days: map.quotation_expiry_days || '7',
        default_low_stock_threshold: map.default_low_stock_threshold || '5',
        staff_registration_code: map.staff_registration_code || '',
        store_name: map.store_name || '',
        store_address: map.store_address || '',
        store_phone: map.store_phone || '',
        store_hours: map.store_hours || '',
        store_latitude: map.store_latitude || '',
        store_longitude: map.store_longitude || '',
        promotions: map.promotions || '[]',
      }
    },

    async updateSettings(entries) {
      const rows = Object.entries(entries).map(([key, value]) => ({ key, value: String(value ?? '') }))
      unwrap(await supabase.from('settings').upsert(rows, { onConflict: 'key' }))
      return this.getSettings()
    },
  }
}
