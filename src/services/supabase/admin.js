import { unwrap } from './helpers.js'
import { friendlyError } from '../errors.js'

const PRODUCT_ADMIN_SELECT = `
  id, name, description, brand, category_id, image_url, unit, price,
  low_stock_threshold, is_sample, is_featured, is_active, created_at, updated_at,
  categories ( id, name ),
  inventory ( physical_stock, allocated_stock )
`

function mapAdminProduct(row) {
  if (!row) return null
  const category = Array.isArray(row.categories) ? row.categories[0] : row.categories
  const inventory = Array.isArray(row.inventory) ? row.inventory[0] : row.inventory
  const physical = inventory?.physical_stock ?? 0
  const allocated = inventory?.allocated_stock ?? 0
  const { categories, inventory: _inv, ...rest } = row
  const available = Math.max(physical - allocated, 0)
  return {
    ...rest,
    category_name: category?.name || '',
    physical_stock: physical,
    allocated_stock: allocated,
    available_stock: available,
    stock_status:
      available <= 0 ? 'out_of_stock' : available <= (rest.low_stock_threshold ?? 5) ? 'low_stock' : 'in_stock',
  }
}

async function rpc(supabase, name, args) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw new Error(friendlyError(error.message))
  return data
}

// Customer and admin views share one item shape: items[] with product info.
function mapItems(rows) {
  return (rows || []).map((item) => ({
    ...item,
    product_name: item.products?.name || item.product_name_snapshot || 'Product',
    product_unit: item.products?.unit || '',
  }))
}

function mapAdminQuotation(row) {
  if (!row) return null
  const { quotation_items, ...rest } = row
  return { ...rest, items: mapItems(quotation_items) }
}

function mapAdminReservation(row) {
  if (!row) return null
  const { reservation_items, ...rest } = row
  return { ...rest, items: mapItems(reservation_items) }
}

export function createSupabaseAdminApi(supabase) {
  return {
    // ---- Quotations --------------------------------------------------------
    async listQuotations(filters = {}) {
      const { status = '', q = '', page = 1, pageSize = 20 } = filters
      let query = supabase.from('quotations').select('*', { count: 'exact' })
      if (status) query = query.eq('status', status)
      if (q.trim()) {
        const needle = q.trim().replace(/[%_,()]/g, ' ')
        query = query.or(
          `quotation_number.ilike.%${needle}%,customer_name.ilike.%${needle}%,customer_email.ilike.%${needle}%`,
        )
      }
      const start = (page - 1) * pageSize
      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(start, start + pageSize - 1)
      if (error) throw new Error(friendlyError(error.message))
      return { items: data || [], total: count ?? 0, page, pageSize }
    },

    async adminGetQuotation(id) {
      const data = unwrap(
        await supabase
          .from('quotations')
          .select('*, quotation_items (*, products ( id, unit, name, image_url ))')
          .eq('id', id)
          .maybeSingle(),
      )
      if (!data) throw new Error('Quotation not found.')
      return mapAdminQuotation(data)
    },

    async adminUpdateQuotation({ id, status, items, notes }) {
      const payload = items
        ? items.map((i) => ({
            product_id: i.product_id,
            quantity: Number(i.quantity),
            quoted_unit_price: Number(i.quoted_unit_price),
          }))
        : null
      return rpc(supabase, 'update_quotation', {
        p_id: id,
        p_status: status ?? null,
        p_items: payload,
        p_admin_notes: notes ?? null,
      })
    },

    // ---- Reservations ------------------------------------------------------
    async listReservations(filters = {}) {
      await rpc(supabase, 'expire_reservations', {}).catch(() => 0)
      const { status = '', q = '', page = 1, pageSize = 20 } = filters
      let query = supabase.from('reservations').select('*', { count: 'exact' })
      if (status) query = query.eq('status', status)
      if (q.trim()) {
        const needle = q.trim().replace(/[%_,()]/g, ' ')
        query = query.or(
          `reservation_number.ilike.%${needle}%,customer_name.ilike.%${needle}%,customer_email.ilike.%${needle}%`,
        )
      }
      const start = (page - 1) * pageSize
      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(start, start + pageSize - 1)
      if (error) throw new Error(friendlyError(error.message))
      return { items: data || [], total: count ?? 0, page, pageSize }
    },

    async adminGetReservation(id) {
      const data = unwrap(
        await supabase
          .from('reservations')
          .select('*, reservation_items (*, products ( id, unit, name, image_url ))')
          .eq('id', id)
          .maybeSingle(),
      )
      if (!data) throw new Error('Reservation not found.')
      return mapAdminReservation(data)
    },

    expireAll() {
      return rpc(supabase, 'expire_reservations', {}).catch(() => 0)
    },

    confirmReservation(id) {
      return rpc(supabase, 'confirm_reservation', { p_id: id })
    },

    rejectReservation(id, reason = '') {
      return rpc(supabase, 'reject_reservation', { p_id: id, p_reason: reason })
    },

    markReadyForPickup(id, instructions = '') {
      return rpc(supabase, 'mark_ready_for_pickup', { p_id: id, p_instructions: instructions })
    },

    completeReservation(id) {
      return rpc(supabase, 'complete_reservation', { p_id: id })
    },

    adminCancelReservation(id, reason = '') {
      return rpc(supabase, 'cancel_reservation', { p_id: id, p_reason: reason })
    },

    // ---- Products ----------------------------------------------------------
    async listProductsAdmin(filters = {}) {
      const { q = '', category = '', active = '', page = 1, pageSize = 20 } = filters
      let query = supabase.from('products').select(PRODUCT_ADMIN_SELECT, { count: 'exact' })
      if (q.trim()) {
        const needle = q.trim().replace(/[%_,()]/g, ' ')
        query = query.or(`name.ilike.%${needle}%,brand.ilike.%${needle}%`)
      }
      if (category) query = query.eq('category_id', category)
      if (active === 'active') query = query.eq('is_active', true)
      if (active === 'archived') query = query.eq('is_active', false)
      const start = (page - 1) * pageSize
      const { data, error, count } = await query
        .order('updated_at', { ascending: false })
        .range(start, start + pageSize - 1)
      if (error) throw new Error(friendlyError(error.message))
      return { items: (data || []).map(mapAdminProduct), total: count ?? 0, page, pageSize }
    },

    async getProductAdmin(id) {
      const row = unwrap(
        await supabase.from('products').select(PRODUCT_ADMIN_SELECT).eq('id', id).maybeSingle(),
      )
      if (!row) throw new Error('Product not found.')
      return mapAdminProduct(row)
    },

    createProduct(data) {
      return rpc(supabase, 'create_product', {
        p_name: data.name,
        p_description: data.description || '',
        p_brand: data.brand || '',
        p_category_id: data.category_id || null,
        p_image_url: data.image_url || '',
        p_unit: data.unit || 'piece',
        p_price: Number(data.price),
        p_low_stock_threshold: Number(data.low_stock_threshold ?? 5),
        p_is_featured: Boolean(data.is_featured),
        p_initial_stock: Number(data.initial_stock ?? 0),
      })
    },

    updateProduct(id, data) {
      return rpc(supabase, 'update_product', {
        p_id: id,
        p_name: data.name,
        p_description: data.description || '',
        p_brand: data.brand || '',
        p_category_id: data.category_id || null,
        p_image_url: data.image_url || '',
        p_unit: data.unit || 'piece',
        p_price: Number(data.price),
        p_low_stock_threshold: Number(data.low_stock_threshold ?? 5),
        p_is_featured: Boolean(data.is_featured),
      })
    },

    async setProductActive(id, active) {
      await rpc(supabase, 'set_product_active', { p_id: id, p_active: Boolean(active) })
    },

    // ---- Inventory ---------------------------------------------------------
    async listInventory(filters = {}) {
      const { q = '', availability = '', page = 1, pageSize = 20 } = filters
      let query = supabase
        .from('products')
        .select(PRODUCT_ADMIN_SELECT, { count: 'exact' })
        .eq('is_active', true)
      if (q.trim()) {
        const needle = q.trim().replace(/[%_,()]/g, ' ')
        query = query.or(`name.ilike.%${needle}%,brand.ilike.%${needle}%`)
      }
      if (!availability) {
        const start = (page - 1) * pageSize
        const { data, error, count } = await query
          .order('name', { ascending: true })
          .range(start, start + pageSize - 1)
        if (error) throw new Error(friendlyError(error.message))
        const items = (data || []).map(mapAdminProduct)
        return { items, total: count ?? 0, page, pageSize }
      }
      // stock_status is computed, not a column: filter first, then paginate in JS.
      const { data, error } = await query.order('name', { ascending: true })
      if (error) throw new Error(friendlyError(error.message))
      const filtered = (data || [])
        .map(mapAdminProduct)
        .filter((p) => p.stock_status === availability)
      const start = (page - 1) * pageSize
      return {
        items: filtered.slice(start, start + pageSize),
        total: filtered.length,
        page,
        pageSize,
      }
    },

    stockMove({ product_id, type, quantity, notes }) {
      if (type === 'stock_in') {
        return rpc(supabase, 'stock_receive', { p_product_id: product_id, p_quantity: Number(quantity), p_notes: notes || '' })
      }
      if (type === 'stock_out') {
        return rpc(supabase, 'stock_deduct', { p_product_id: product_id, p_quantity: Number(quantity), p_notes: notes || '' })
      }
      if (type === 'adjustment') {
        return rpc(supabase, 'adjust_stock', { p_product_id: product_id, p_delta: Number(quantity), p_notes: notes || '' })
      }
      throw new Error('Invalid movement type.')
    },

    async listMovements(filters = {}) {
      const { product_id = '', type = '', page = 1, pageSize = 20 } = filters
      let query = supabase
        .from('stock_movements')
        .select('*, products ( id, name ), profiles ( id, full_name )', { count: 'exact' })
      if (product_id) query = query.eq('product_id', product_id)
      if (type) query = query.eq('movement_type', type)
      const start = (page - 1) * pageSize
      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(start, start + pageSize - 1)
      if (error) throw new Error(friendlyError(error.message))
      const items = (data || []).map((m) => {
        const product = Array.isArray(m.products) ? m.products[0] : m.products
        const performer = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles
        const { products, profiles, ...rest } = m
        return {
          ...rest,
          product_name: product?.name || '(deleted)',
          performed_by_name: performer?.full_name || 'System',
        }
      })
      return { items, total: count ?? 0, page, pageSize }
    },

    // ---- Customers ---------------------------------------------------------
    async listCustomers(filters = {}) {
      const { q = '', role = '', page = 1, pageSize = 20 } = filters
      let query = supabase.from('profiles').select('*', { count: 'exact' })
      if (q.trim()) {
        const needle = q.trim().replace(/[%_,()]/g, ' ')
        query = query.or(`full_name.ilike.%${needle}%,email.ilike.%${needle}%`)
      }
      if (role) query = query.eq('role', role)
      const start = (page - 1) * pageSize
      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(start, start + pageSize - 1)
      if (error) throw new Error(friendlyError(error.message))
      return { items: data || [], total: count ?? 0, page, pageSize }
    },

    setUserRole(userId, role) {
      return rpc(supabase, 'set_user_role', { p_user_id: userId, p_role: role })
    },

    setUserActive(userId, active) {
      return rpc(supabase, 'set_user_active', { p_user_id: userId, p_active: Boolean(active) })
    },

    // ---- Audit / stats / uploads ------------------------------------------
    async listAuditLogs(filters = {}) {
      const { q = '', page = 1, pageSize = 25 } = filters
      let query = supabase
        .from('audit_logs')
        .select('*, profiles ( id, full_name )', { count: 'exact' })
      if (q.trim()) {
        const needle = q.trim().replace(/[%_,()]/g, ' ')
        query = query.or(`action.ilike.%${needle}%,entity_type.ilike.%${needle}%`)
      }
      const start = (page - 1) * pageSize
      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(start, start + pageSize - 1)
      if (error) throw new Error(friendlyError(error.message))
      const items = (data || []).map((a) => {
        const performer = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles
        const { profiles, ...rest } = a
        return { ...rest, user_name: performer?.full_name || 'System' }
      })
      return { items, total: count ?? 0, page, pageSize }
    },

    async getDashboardStats() {
      await rpc(supabase, 'expire_reservations', {}).catch(() => 0)
      const [productsRes, categoriesRes, inventoryRes, availabilityRes, quotationsRes, reservationsRes] =
        await Promise.all([
          supabase.from('products').select('id', { count: 'exact', head: true }).eq('is_active', true),
          supabase.from('categories').select('id', { count: 'exact', head: true }),
          supabase.from('inventory').select('physical_stock'),
          supabase.from('product_availability').select('available_stock, stock_status'),
          supabase.from('quotations').select('status'),
          supabase.from('reservations').select('status'),
        ])
      const availability = availabilityRes.data || []
      const quotationCounts = countBy(quotationsRes.data || [], 'status')
      const reservationCounts = countBy(reservationsRes.data || [], 'status')
      return {
        active_products: productsRes.count ?? 0,
        total_categories: categoriesRes.count ?? 0,
        total_physical_stock: (inventoryRes.data || []).reduce((s, r) => s + (r.physical_stock || 0), 0),
        low_stock_products: availability.filter((a) => a.stock_status === 'low_stock').length,
        out_of_stock_products: availability.filter((a) => a.stock_status === 'out_of_stock').length,
        pending_quotations: quotationCounts.pending || 0,
        pending_reservations: reservationCounts.pending || 0,
        confirmed_reservations: reservationCounts.confirmed || 0,
        ready_for_pickup: reservationCounts.ready_for_pickup || 0,
        completed_reservations: reservationCounts.completed || 0,
        reservations_by_status: {
          pending: reservationCounts.pending || 0,
          confirmed: reservationCounts.confirmed || 0,
          ready_for_pickup: reservationCounts.ready_for_pickup || 0,
          completed: reservationCounts.completed || 0,
          rejected: reservationCounts.rejected || 0,
          cancelled: reservationCounts.cancelled || 0,
          expired: reservationCounts.expired || 0,
        },
        stock_by_category: await this.stockByCategory(),
      }
    },

    async stockByCategory() {
      const rows = unwrap(
        await supabase
          .from('products')
          .select('categories ( name ), inventory ( physical_stock )')
          .eq('is_active', true),
      )
      const totals = new Map()
      rows.forEach((r) => {
        const category = Array.isArray(r.categories) ? r.categories[0] : r.categories
        const inventory = Array.isArray(r.inventory) ? r.inventory[0] : r.inventory
        const name = category?.name || 'Uncategorized'
        totals.set(name, (totals.get(name) || 0) + (inventory?.physical_stock || 0))
      })
      return [...totals.entries()].map(([name, stock]) => ({ name, stock }))
    },

    async uploadProductImage(file) {
      if (!file) throw new Error('No file selected.')
      if (!file.type.startsWith('image/')) throw new Error('Only image files can be uploaded.')
      if (file.size > 5 * 1024 * 1024) throw new Error('Image must be smaller than 5MB.')
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
      const path = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
      const { error } = await supabase.storage.from('product-images').upload(path, file, {
        cacheControl: '3600',
        upsert: false,
      })
      if (error) throw new Error(friendlyError(error.message))
      const { data } = supabase.storage.from('product-images').getPublicUrl(path)
      return data.publicUrl
    },

    async updateSettings(entries) {
      const rows = Object.entries(entries).map(([key, value]) => ({ key, value: String(value ?? '') }))
      unwrap(await supabase.from('settings').upsert(rows, { onConflict: 'key' }))
      const saved = unwrap(await supabase.from('settings').select('key, value'))
      const map = Object.fromEntries(saved.map((r) => [r.key, r.value]))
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
  }
}

function countBy(rows, key) {
  const counts = {}
  rows.forEach((r) => {
    const value = r[key]
    counts[value] = (counts[value] || 0) + 1
  })
  return counts
}
