import { loadDb, saveDb, demoSessionUserId } from './db.js'
import { availabilityOf, delay, genNumber, writeAudit, writeMovement } from './helpers.js'

function reservationView(db, reservation, includeItems = false) {
  if (!reservation) return null
  const view = { ...reservation }
  if (includeItems) {
    view.items = db.reservation_items
      .filter((i) => i.reservation_id === reservation.id)
      .map((item) => {
        const product = db.products.find((p) => p.id === item.product_id)
        return {
          ...item,
          product_name: item.product_name_snapshot || product?.name || 'Product',
          product_unit: product?.unit || '',
          product_image: product?.image_url || '',
        }
      })
  }
  return view
}

function releaseAllocation(db, reservationId, reason) {
  const items = db.reservation_items.filter((i) => i.reservation_id === reservationId)
  for (const item of items) {
    const inv = db.inventory.find((i) => i.product_id === item.product_id)
    if (!inv) continue
    const prev = inv.physical_stock
    const prevAlloc = inv.allocated_stock
    const nextAlloc = Math.max(prevAlloc - item.quantity, 0)
    if (nextAlloc !== prevAlloc) {
      inv.allocated_stock = nextAlloc
      inv.updated_at = new Date().toISOString()
      writeMovement(db, item.product_id, 'reservation_release', item.quantity, prev, prev, prevAlloc, nextAlloc, 'reservation', reservationId, reason)
    }
  }
}

export function createDemoReservationApi() {
  return {
    async expireReservations() {
      const db = loadDb()
      const now = Date.now()
      let count = 0
      for (const r of db.reservations) {
        if (r.status === 'confirmed' && r.expires_at && new Date(r.expires_at).getTime() < now) {
          r.status = 'expired'
          r.updated_at = new Date().toISOString()
          releaseAllocation(db, r.id, 'Reservation expired')
          writeAudit(db, null, 'reservation_expired', 'reservation', r.id, {})
          count += 1
        }
      }
      if (count > 0) saveDb(db)
      return count
    },

    async submitReservation({ items, notes = '' }) {
      const userId = demoSessionUserId()
      await delay(350)
      const db = loadDb()
      if (!userId) throw new Error('You must be signed in to reserve products.')
      if (!items?.length) throw new Error('Reservation must contain at least one product.')
      const profile = db.profiles.find((p) => p.id === userId)
      if (!profile) throw new Error('Your customer profile was not found. Please sign in again.')

      // Re-check inventory exactly like the database function does.
      const merged = new Map()
      for (const line of items) {
        const qty = Number(line.quantity)
        if (!Number.isFinite(qty) || qty <= 0) throw new Error('Invalid quantity for a selected product.')
        const product = db.products.find((p) => p.id === line.product_id && p.is_active)
        if (!product) throw new Error('One of the selected products is unavailable.')
        merged.set(product.id, (merged.get(product.id) || 0) + qty)
      }
      for (const [productId, qty] of merged) {
        const product = db.products.find((p) => p.id === productId)
        const avail = availabilityOf(db, productId, product)
        if (qty > avail.available_stock) {
          throw new Error(
            `Insufficient available stock for ${product.name} (available: ${avail.available_stock} ${product.unit}).`,
          )
        }
      }

      const id = `demo-rsv-${Date.now()}`
      const now = new Date().toISOString()
      const reservation = {
        id,
        reservation_number: genNumber(db, 'RSV'),
        customer_id: userId,
        status: 'pending',
        customer_notes: notes,
        administrator_notes: '',
        pickup_instructions: '',
        customer_name: profile.full_name,
        customer_email: profile.email,
        customer_phone: profile.phone,
        subtotal: 0,
        created_at: now,
        updated_at: now,
        confirmed_at: null,
        expires_at: null,
        ready_for_pickup_at: null,
        completed_at: null,
        cancelled_at: null,
      }
      db.reservations.unshift(reservation)

      let total = 0
      merged.forEach((qty, productId) => {
        const product = db.products.find((p) => p.id === productId)
        const subtotal = qty * product.price
        total += subtotal
        db.reservation_items.push({
          id: `demo-ri-${Math.random().toString(36).slice(2)}`,
          reservation_id: id,
          product_id: productId,
          product_name_snapshot: product.name,
          quantity: qty,
          unit_price_snapshot: product.price,
          subtotal,
        })
      })
      reservation.subtotal = total
      writeAudit(db, userId, 'reservation_submitted', 'reservation', id, { number: reservation.reservation_number })
      // Mirror the DB trigger: notify every active admin (except the submitter).
      db.profiles
        .filter((p) => p.role === 'admin' && p.is_active !== false && p.id !== userId)
        .forEach((admin) => {
          db.notifications.unshift({
            id: `demo-notif-${Math.random().toString(36).slice(2)}`,
            user_id: admin.id,
            type: 'reservation_submitted',
            title: 'New reservation',
            body: `${profile.full_name} has made a product reservation (${reservation.reservation_number}).`,
            entity_type: 'reservation',
            entity_id: id,
            read_at: null,
            created_at: now,
          })
        })
      saveDb(db)
      return { id, reservation_number: reservation.reservation_number, status: reservation.status, subtotal: total }
    },

    async listMyReservations() {
      const userId = demoSessionUserId()
      await this.expireReservations()
      const db = loadDb()
      return db.reservations
        .filter((r) => r.customer_id === userId)
        .map((r) => reservationView(db, r, true))
    },

    async getReservation(id) {
      const userId = demoSessionUserId()
      await this.expireReservations()
      const db = loadDb()
      const reservation = db.reservations.find((r) => r.id === id)
      if (!reservation) throw new Error('Reservation not found.')
      const profile = db.profiles.find((p) => p.id === userId)
      const isAdmin = profile?.role === 'admin'
      if (reservation.customer_id !== userId && !isAdmin) {
        throw new Error('You do not have permission to view this reservation.')
      }
      return reservationView(db, reservation, true)
    },

    async cancelReservation(id, reason = '') {
      const userId = demoSessionUserId()
      await delay(250)
      const db = loadDb()
      const reservation = db.reservations.find((r) => r.id === id)
      if (!reservation) throw new Error('Reservation not found.')
      const profile = db.profiles.find((p) => p.id === userId)
      const isAdmin = profile?.role === 'admin'
      if (reservation.customer_id !== userId && !isAdmin) {
        throw new Error('You can only cancel your own reservations.')
      }
      if (!['pending', 'confirmed', 'ready_for_pickup'].includes(reservation.status)) {
        throw new Error(
          'This reservation can no longer be cancelled (status must be pending, confirmed, or ready for pickup).',
        )
      }
      const hadAllocation = ['confirmed', 'ready_for_pickup'].includes(reservation.status)
      reservation.status = 'cancelled'
      reservation.cancelled_at = new Date().toISOString()
      reservation.updated_at = new Date().toISOString()
      if (reason) reservation.administrator_notes = reason
      if (hadAllocation) releaseAllocation(db, id, 'Reservation cancelled')
      writeAudit(db, userId, 'reservation_cancelled', 'reservation', id, {
        number: reservation.reservation_number,
        released_allocation: hadAllocation,
        by: reservation.customer_id === userId ? 'customer' : 'admin',
      })
      saveDb(db)
      return { id, status: reservation.status }
    },

    _view: reservationView,
  }
}
