import { loadDb, saveDb, getSettingInt, nextId, nowIso, demoSessionUserId } from './db.js'
import { availabilityOf, withAvailability, delay, writeAudit, writeMovement } from './helpers.js'
import { createDemoReservationApi } from './reservations.js'

function staffProfile(db, userId) {
  const profile = db.profiles.find((p) => p.id === userId)
  if (!profile || profile.is_active === false) throw new Error('You must be signed in as staff.')
  if (!['admin', 'staff'].includes(profile.role)) {
    throw new Error('Only administrators can perform this action.')
  }
  return profile
}

function adminProfile(db, userId) {
  const profile = staffProfile(db, userId)
  if (profile.role !== 'admin') {
    throw new Error('Only administrators can perform this action.')
  }
  return profile
}

export function createDemoAdminApi() {
  const uid = () => demoSessionUserId()

  return {
    // ---- Quotations --------------------------------------------------------
    async listQuotations(filters = {}) {
      await delay()
      staffProfile(db(), uid())
      const { status = '', q = '', page = 1, pageSize = 20 } = filters
      let items = [...db().quotations]
      if (status) items = items.filter((x) => x.status === status)
      if (q.trim()) {
        const needle = q.trim().toLowerCase()
        items = items.filter(
          (x) =>
            x.quotation_number.toLowerCase().includes(needle) ||
            x.customer_name.toLowerCase().includes(needle) ||
            x.customer_email.toLowerCase().includes(needle),
        )
      }
      const total = items.length
      const start = (page - 1) * pageSize
      return { items: items.slice(start, start + pageSize), total, page, pageSize }
    },

    async adminGetQuotation(id) {
      const database = db()
      staffProfile(database, uid())
      const quotation = database.quotations.find((q) => q.id === id)
      if (!quotation) throw new Error('Quotation not found.')
      return {
        ...quotation,
        items: database.quotation_items
          .filter((i) => i.quotation_id === id)
          .map((item) => {
            const product = database.products.find((p) => p.id === item.product_id)
            return {
              ...item,
              product_name: item.product_name || product?.name || 'Product',
              product_unit: product?.unit || '',
            }
          }),
      }
    },

    async adminUpdateQuotation({ id, status, items, notes }) {
      await delay(300)
      const database = db()
      const profile = staffProfile(database, uid())
      const quotation = database.quotations.find((q) => q.id === id)
      if (!quotation) throw new Error('Quotation not found.')
      if (['cancelled', 'expired'].includes(quotation.status)) {
        throw new Error('This quotation is closed and cannot be edited.')
      }
      if (items) {
        if (!items.length) throw new Error('A quotation must contain at least one product line.')
        database.quotation_items = database.quotation_items.filter((i) => i.quotation_id !== id)
        let total = 0
        for (const line of items) {
          const qty = Number(line.quantity)
          const price = Number(line.quoted_unit_price)
          if (!Number.isFinite(qty) || qty <= 0) throw new Error('Invalid quantity in quotation items.')
          if (!Number.isFinite(price) || price < 0) throw new Error('Invalid quoted price in quotation items.')
          const product = database.products.find((p) => p.id === line.product_id)
          if (!product) throw new Error('A referenced product no longer exists.')
          const subtotal = qty * price
          total += subtotal
          database.quotation_items.push({
            id: nextId(database, 'qi'),
            quotation_id: id,
            product_id: product.id,
            product_name: product.name,
            quantity: qty,
            quoted_unit_price: price,
            subtotal,
          })
        }
        quotation.subtotal = total
        quotation.total_amount = total
      }
      const allowed = ['pending', 'under_review', 'quotation_ready', 'accepted', 'rejected']
      if (status) {
        if (!allowed.includes(status)) throw new Error(`Status ${status} cannot be set by an administrator.`)
        quotation.status = status
      }
      if (notes !== undefined && notes !== null) quotation.administrator_notes = notes
      quotation.updated_at = nowIso()
      writeAudit(database, profile.id, 'quotation_updated', 'quotation', id, { status: quotation.status })
      saveDb(database)
      return { id, status: quotation.status, total_amount: quotation.total_amount }
    },

    // ---- Reservations ------------------------------------------------------
    async listReservations(filters = {}) {
      await this.expireAll()
      staffProfile(db(), uid())
      const { status = '', q = '', page = 1, pageSize = 20 } = filters
      let items = [...db().reservations]
      if (status) items = items.filter((x) => x.status === status)
      if (q.trim()) {
        const needle = q.trim().toLowerCase()
        items = items.filter(
          (x) =>
            x.reservation_number.toLowerCase().includes(needle) ||
            x.customer_name.toLowerCase().includes(needle) ||
            x.customer_email.toLowerCase().includes(needle),
        )
      }
      const total = items.length
      const start = (page - 1) * pageSize
      return { items: items.slice(start, start + pageSize), total, page, pageSize }
    },

    async adminGetReservation(id) {
      await this.expireAll()
      const database = db()
      staffProfile(database, uid())
      const reservation = database.reservations.find((r) => r.id === id)
      if (!reservation) throw new Error('Reservation not found.')
      return {
        ...reservation,
        items: database.reservation_items
          .filter((i) => i.reservation_id === id)
          .map((item) => {
            const product = database.products.find((p) => p.id === item.product_id)
            return {
              ...item,
              product_name: item.product_name_snapshot || product?.name || 'Product',
              product_unit: product?.unit || '',
            }
          }),
      }
    },

    async expireAll() {
      const database = db()
      const now = Date.now()
      let count = 0
      for (const r of database.reservations) {
        if (r.status === 'confirmed' && r.expires_at && new Date(r.expires_at).getTime() < now) {
          r.status = 'expired'
          r.updated_at = nowIso()
          const items = database.reservation_items.filter((i) => i.reservation_id === r.id)
          for (const item of items) {
            const inv = database.inventory.find((i) => i.product_id === item.product_id)
            if (!inv) continue
            const prevAlloc = inv.allocated_stock
            const nextAlloc = Math.max(prevAlloc - item.quantity, 0)
            if (nextAlloc !== prevAlloc) {
              inv.allocated_stock = nextAlloc
              writeMovement(database, item.product_id, 'reservation_release', item.quantity, inv.physical_stock, inv.physical_stock, prevAlloc, nextAlloc, 'reservation', r.id, 'Reservation expired')
            }
          }
          count += 1
        }
      }
      if (count > 0) saveDb(database)
      return count
    },

    async confirmReservation(id) {
      await delay(300)
      const database = db()
      const profile = staffProfile(database, uid())
      const reservation = database.reservations.find((r) => r.id === id)
      if (!reservation) throw new Error('Reservation not found.')
      if (reservation.status !== 'pending') {
        throw new Error(`Only pending reservations can be confirmed (current status: ${reservation.status}).`)
      }
      // Re-check availability under "lock" (single-threaded in demo).
      const items = database.reservation_items.filter((i) => i.reservation_id === id)
      for (const item of items) {
        const product = database.products.find((p) => p.id === item.product_id)
        const avail = availabilityOf(database, item.product_id, product)
        if (item.quantity > avail.available_stock) {
          throw new Error(
            `Insufficient available stock to confirm this reservation (available: ${avail.available_stock}).`,
          )
        }
      }
      const hours = getSettingInt(database, 'reservation_expiration_hours', 48)
      for (const item of items) {
        const inv = database.inventory.find((i) => i.product_id === item.product_id)
        const prev = inv.physical_stock
        const prevAlloc = inv.allocated_stock
        const nextAlloc = prevAlloc + item.quantity
        inv.allocated_stock = nextAlloc
        inv.updated_at = nowIso()
        writeMovement(database, item.product_id, 'reservation_allocate', item.quantity, prev, prev, prevAlloc, nextAlloc, 'reservation', id, 'Stock allocated on reservation confirmation', profile.id)
      }
      reservation.status = 'confirmed'
      reservation.confirmed_at = nowIso()
      reservation.expires_at = new Date(Date.now() + hours * 3600_000).toISOString()
      reservation.updated_at = nowIso()
      writeAudit(database, profile.id, 'reservation_confirmed', 'reservation', id, { number: reservation.reservation_number })
      saveDb(database)
      return { id, status: reservation.status, expires_at: reservation.expires_at }
    },

    async rejectReservation(id, reason = '') {
      await delay(250)
      const database = db()
      const profile = staffProfile(database, uid())
      const reservation = database.reservations.find((r) => r.id === id)
      if (!reservation || reservation.status !== 'pending') {
        throw new Error('Only pending reservations can be rejected.')
      }
      reservation.status = 'rejected'
      if (reason) reservation.administrator_notes = reason
      reservation.updated_at = nowIso()
      writeAudit(database, profile.id, 'reservation_rejected', 'reservation', id, { number: reservation.reservation_number, reason })
      saveDb(database)
      return { id, status: reservation.status }
    },

    async markReadyForPickup(id, instructions = '') {
      await delay(250)
      const database = db()
      const profile = staffProfile(database, uid())
      const reservation = database.reservations.find((r) => r.id === id)
      if (!reservation || reservation.status !== 'confirmed') {
        throw new Error('Only confirmed reservations can be marked ready for pickup.')
      }
      reservation.status = 'ready_for_pickup'
      reservation.ready_for_pickup_at = nowIso()
      if (instructions) reservation.pickup_instructions = instructions
      reservation.updated_at = nowIso()
      writeAudit(database, profile.id, 'reservation_ready_for_pickup', 'reservation', id, {})
      saveDb(database)
      return { id, status: reservation.status }
    },

    async completeReservation(id) {
      await delay(300)
      const database = db()
      const profile = staffProfile(database, uid())
      const reservation = database.reservations.find((r) => r.id === id)
      if (!reservation || !['confirmed', 'ready_for_pickup'].includes(reservation.status)) {
        throw new Error('Only confirmed or ready-for-pickup reservations can be completed.')
      }
      reservation.status = 'completed'
      reservation.completed_at = nowIso()
      reservation.updated_at = nowIso()
      const items = database.reservation_items.filter((i) => i.reservation_id === id)
      for (const item of items) {
        const inv = database.inventory.find((i) => i.product_id === item.product_id)
        if (!inv) throw new Error('Inventory record is missing for a reserved product.')
        if (inv.physical_stock < item.quantity) {
          throw new Error('Cannot complete: physical stock would go negative for a product.')
        }
        const prev = inv.physical_stock
        const prevAlloc = inv.allocated_stock
        const nextStock = prev - item.quantity
        const nextAlloc = Math.max(prevAlloc - item.quantity, 0)
        inv.physical_stock = nextStock
        inv.allocated_stock = nextAlloc
        inv.updated_at = nowIso()
        writeMovement(database, item.product_id, 'reservation_deduct', item.quantity, prev, nextStock, prevAlloc, nextAlloc, 'reservation', id, 'Products collected by customer', profile.id)
      }
      writeAudit(database, profile.id, 'reservation_completed', 'reservation', id, { number: reservation.reservation_number })
      saveDb(database)
      return { id, status: reservation.status }
    },

    async adminCancelReservation(id, reason = '') {
      const reservations = createDemoReservationApi()
      return reservations.cancelReservation(id, reason)
    },

    // ---- Products ----------------------------------------------------------
    async listProductsAdmin(filters = {}) {
      await delay()
      staffProfile(db(), uid())
      const { q = '', category = '', active = '', page = 1, pageSize = 20 } = filters
      let items = db().products.map((p) => withAvailability(db(), p))
      if (q.trim()) {
        const needle = q.trim().toLowerCase()
        items = items.filter((p) => p.name.toLowerCase().includes(needle) || p.brand.toLowerCase().includes(needle))
      }
      if (category) items = items.filter((p) => p.category_id === category)
      if (active === 'active') items = items.filter((p) => p.is_active)
      if (active === 'archived') items = items.filter((p) => !p.is_active)
      items.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
      const total = items.length
      const start = (page - 1) * pageSize
      return { items: items.slice(start, start + pageSize), total, page, pageSize }
    },

    async getProductAdmin(id) {
      await delay()
      staffProfile(db(), uid())
      const product = db().products.find((p) => p.id === id)
      if (!product) throw new Error('Product not found.')
      return withAvailability(db(), product)
    },

    async createProduct(data) {
      await delay(300)
      const database = db()
      const profile = staffProfile(database, uid())
      const name = String(data.name || '').trim()
      if (name.length < 2) throw new Error('Product name is required.')
      const price = Number(data.price)
      if (!Number.isFinite(price) || price < 0) throw new Error('Price must be zero or greater.')
      const threshold = Number(data.low_stock_threshold ?? 5)
      const initial = Number(data.initial_stock ?? 0)
      if (threshold < 0) throw new Error('Low stock threshold cannot be negative.')
      if (initial < 0) throw new Error('Initial stock cannot be negative.')

      const id = nextId(database, 'demo-product')
      const now = nowIso()
      database.products.push({
        id,
        name,
        description: data.description || '',
        brand: data.brand || '',
        category_id: data.category_id || null,
        image_url: data.image_url || '',
        unit: data.unit || 'piece',
        price,
        low_stock_threshold: threshold,
        is_sample: false,
        is_featured: Boolean(data.is_featured),
        is_active: true,
        created_at: now,
        updated_at: now,
      })
      database.inventory.push({ id: nextId(database, 'inv'), product_id: id, physical_stock: initial, allocated_stock: 0, updated_at: now })
      if (initial > 0) writeMovement(database, id, 'stock_in', initial, 0, initial, 0, 0, 'manual', '', 'Initial stock on product creation', profile.id)
      writeAudit(database, profile.id, 'product_created', 'product', id, { name, initial_stock: initial })
      saveDb(database)
      return { id, name, price }
    },

    async updateProduct(id, data) {
      await delay(250)
      const database = db()
      const profile = staffProfile(database, uid())
      const product = database.products.find((p) => p.id === id)
      if (!product) throw new Error('Product not found.')
      const name = String(data.name || '').trim()
      if (name.length < 2) throw new Error('Product name is required.')
      const price = Number(data.price)
      if (!Number.isFinite(price) || price < 0) throw new Error('Price must be zero or greater.')
      const oldPrice = product.price
      Object.assign(product, {
        name,
        description: data.description || '',
        brand: data.brand || '',
        category_id: data.category_id || null,
        image_url: data.image_url || product.image_url,
        unit: data.unit || 'piece',
        price,
        low_stock_threshold: Math.max(Number(data.low_stock_threshold ?? 5), 0),
        is_featured: Boolean(data.is_featured),
        updated_at: nowIso(),
      })
      writeAudit(database, profile.id, 'product_updated', 'product', id, { name, old_price: oldPrice, new_price: price })
      saveDb(database)
      return { id, name, price }
    },

    async setProductActive(id, active) {
      await delay(150)
      const database = db()
      const profile = staffProfile(database, uid())
      const product = database.products.find((p) => p.id === id)
      if (!product) throw new Error('Product not found.')
      product.is_active = Boolean(active)
      product.updated_at = nowIso()
      writeAudit(database, profile.id, active ? 'product_activated' : 'product_archived', 'product', id, {})
      saveDb(database)
    },

    // ---- Inventory ---------------------------------------------------------
    async listInventory(filters = {}) {
      await delay()
      staffProfile(db(), uid())
      const { q = '', page = 1, pageSize = 20, availability = '' } = filters
      let items = db().products
        .filter((p) => p.is_active)
        .map((p) => {
          const avail = availabilityOf(db(), p.id, p)
          return { ...p, ...avail, category_name: db().categories.find((c) => c.id === p.category_id)?.name || '' }
        })
      if (q.trim()) {
        const needle = q.trim().toLowerCase()
        items = items.filter((p) => p.name.toLowerCase().includes(needle) || p.brand.toLowerCase().includes(needle))
      }
      if (availability) items = items.filter((p) => p.stock_status === availability)
      const total = items.length
      const start = (page - 1) * pageSize
      return { items: items.slice(start, start + pageSize), total, page, pageSize }
    },

    async stockMove({ product_id, type, quantity, notes }) {
      await delay(250)
      const database = db()
      const profile = staffProfile(database, uid())
      const inv = database.inventory.find((i) => i.product_id === product_id)
      if (!inv) throw new Error('Inventory record not found for this product.')
      const qty = Number(quantity)
      const prev = inv.physical_stock
      const alloc = inv.allocated_stock
      let next
      let moveType
      if (type === 'stock_in') {
        if (!Number.isFinite(qty) || qty <= 0) throw new Error('Received quantity must be greater than zero.')
        next = prev + qty
        moveType = 'stock_in'
      } else if (type === 'stock_out') {
        if (!Number.isFinite(qty) || qty <= 0) throw new Error('Deducted quantity must be greater than zero.')
        if (qty > prev - alloc) {
          throw new Error(`Cannot deduct ${qty}: only ${prev - alloc} units are unallocated (physical ${prev}, allocated ${alloc}).`)
        }
        next = prev - qty
        moveType = 'stock_out'
      } else if (type === 'adjustment') {
        if (!Number.isFinite(qty) || qty === 0) throw new Error('Adjustment delta must be a non-zero integer.')
        next = prev + qty
        if (next < 0) throw new Error('Adjustment would make physical stock negative.')
        if (next < alloc) throw new Error(`Adjustment would go below allocated stock (${alloc} reserved).`)
        moveType = 'adjustment'
      } else {
        throw new Error('Invalid movement type.')
      }
      inv.physical_stock = next
      inv.updated_at = nowIso()
      writeMovement(database, product_id, moveType, Math.abs(qty), prev, next, alloc, alloc, 'manual', '', notes || '', profile.id)
      writeAudit(database, profile.id, `stock_${moveType}`, 'product', product_id, { quantity: qty, new_stock: next })
      saveDb(database)
      return { physical_stock: next, allocated_stock: alloc, available_stock: next - alloc }
    },

    async listMovements(filters = {}) {
      await delay()
      staffProfile(db(), uid())
      const { product_id = '', type = '', page = 1, pageSize = 20 } = filters
      let items = [...db().stock_movements]
      if (product_id) items = items.filter((m) => m.product_id === product_id)
      if (type) items = items.filter((m) => m.movement_type === type)
      items.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      const total = items.length
      const start = (page - 1) * pageSize
      const pageItems = items.slice(start, start + pageSize).map((m) => ({
        ...m,
        product_name: db().products.find((p) => p.id === m.product_id)?.name || '(deleted)',
        performed_by_name: db().profiles.find((p) => p.id === m.performed_by)?.full_name || 'System',
      }))
      return { items: pageItems, total, page, pageSize }
    },

    // ---- Customers ---------------------------------------------------------
    async listCustomers(filters = {}) {
      await delay()
      staffProfile(db(), uid())
      const { q = '', role = '', page = 1, pageSize = 20 } = filters
      let items = db().profiles.filter((p) => p.email !== 'admin@demo.test' || true)
      items = items.filter((p) => !String(p.id).startsWith('demo-user-admin') || true)
      if (q.trim()) {
        const needle = q.trim().toLowerCase()
        items = items.filter(
          (p) => p.full_name.toLowerCase().includes(needle) || p.email.toLowerCase().includes(needle),
        )
      }
      if (role) items = items.filter((p) => p.role === role)
      items = items.map(({ password, ...rest }) => rest)
      const total = items.length
      const start = (page - 1) * pageSize
      return { items: items.slice(start, start + pageSize), total, page, pageSize }
    },

    async setUserRole(userId, role) {
      await delay(200)
      const database = db()
      adminProfile(database, uid())
      const profile = database.profiles.find((p) => p.id === userId)
      if (!profile) throw new Error('User not found.')
      if (!['customer', 'staff', 'admin'].includes(role)) throw new Error(`Invalid role: ${role}`)
      profile.role = role
      profile.updated_at = nowIso()
      writeAudit(database, uid(), 'user_role_changed', 'profile', userId, { role })
      saveDb(database)
      return { id: userId, role }
    },

    async setUserActive(userId, active) {
      await delay(200)
      const database = db()
      adminProfile(database, uid())
      if (userId === uid()) throw new Error('You cannot deactivate your own account.')
      const profile = database.profiles.find((p) => p.id === userId)
      if (!profile) throw new Error('User not found.')
      profile.is_active = Boolean(active)
      profile.updated_at = nowIso()
      writeAudit(database, uid(), 'user_active_changed', 'profile', userId, { is_active: active })
      saveDb(database)
      return { id: userId, is_active: active }
    },

    // ---- Audit / stats / uploads ------------------------------------------
    async listAuditLogs(filters = {}) {
      await delay()
      staffProfile(db(), uid())
      const { q = '', page = 1, pageSize = 25 } = filters
      let items = [...db().audit_logs]
      if (q.trim()) {
        const needle = q.trim().toLowerCase()
        items = items.filter(
          (a) => a.action.toLowerCase().includes(needle) || a.entity_type.toLowerCase().includes(needle),
        )
      }
      const total = items.length
      const start = (page - 1) * pageSize
      const pageItems = items.slice(start, start + pageSize).map((a) => ({
        ...a,
        user_name: db().profiles.find((p) => p.id === a.user_id)?.full_name || 'System',
      }))
      return { items: pageItems, total, page, pageSize }
    },

    async getDashboardStats() {
      await delay()
      staffProfile(db(), uid())
      const database = db()
      await this.expireAll()
      const products = database.products.filter((p) => p.is_active)
      const availRows = products.map((p) => availabilityOf(database, p.id, p))
      return {
        active_products: products.length,
        total_categories: database.categories.length,
        total_physical_stock: availRows.reduce((sum, a) => sum + a.physical_stock, 0),
        low_stock_products: availRows.filter((a) => a.stock_status === 'low_stock').length,
        out_of_stock_products: availRows.filter((a) => a.stock_status === 'out_of_stock').length,
        pending_quotations: database.quotations.filter((q) => q.status === 'pending').length,
        pending_reservations: database.reservations.filter((r) => r.status === 'pending').length,
        confirmed_reservations: database.reservations.filter((r) => r.status === 'confirmed').length,
        ready_for_pickup: database.reservations.filter((r) => r.status === 'ready_for_pickup').length,
        completed_reservations: database.reservations.filter((r) => r.status === 'completed').length,
        reservations_by_status: {
          pending: database.reservations.filter((r) => r.status === 'pending').length,
          confirmed: database.reservations.filter((r) => r.status === 'confirmed').length,
          ready_for_pickup: database.reservations.filter((r) => r.status === 'ready_for_pickup').length,
          completed: database.reservations.filter((r) => r.status === 'completed').length,
          rejected: database.reservations.filter((r) => r.status === 'rejected').length,
          cancelled: database.reservations.filter((r) => r.status === 'cancelled').length,
          expired: database.reservations.filter((r) => r.status === 'expired').length,
        },
        stock_by_category: database.categories.map((c) => ({
          name: c.name,
          stock: database.products
            .filter((p) => p.category_id === c.id && p.is_active)
            .reduce((sum, p) => sum + (database.inventory.find((i) => i.product_id === p.id)?.physical_stock || 0), 0),
        })),
      }
    },

    async uploadProductImage(file) {
      await delay(400)
      staffProfile(db(), uid())
      if (!file) throw new Error('No file selected.')
      if (!file.type.startsWith('image/')) throw new Error('Only image files can be uploaded.')
      if (file.size > 5 * 1024 * 1024) throw new Error('Image must be smaller than 5MB.')
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(new Error('Could not read the selected file.'))
        reader.readAsDataURL(file)
      })
      return dataUrl
    },

    async updateSettings(entries) {
      await delay(200)
      // Settings writes are admin-only, mirroring the settings RLS policies.
      const profile = db().profiles.find((p) => p.id === uid())
      if (!profile || profile.role !== 'admin') {
        throw new Error('Only administrators can change store settings.')
      }
      const database = db()
      Object.entries(entries).forEach(([key, value]) => {
        database.settings[key] = String(value ?? '')
      })
      saveDb(database)
      return { ...database.settings }
    },
  }
}

function db() {
  return loadDb()
}
