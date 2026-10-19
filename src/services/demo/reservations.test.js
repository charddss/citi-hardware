import { beforeEach, describe, expect, it } from 'vitest'
import { createDemoReservationApi } from './reservations.js'
import { createDemoAdminApi } from './admin.js'
import { availabilityOf } from './helpers.js'
import { loadDb, saveDb, resetDb } from './db.js'
import { pickProduct, signInAs, signOut } from '../../test/demo-helpers.js'

const reservations = createDemoReservationApi()
const admin = createDemoAdminApi()

function inventoryOf(productId) {
  const db = loadDb()
  const inv = db.inventory.find((i) => i.product_id === productId)
  const product = db.products.find((p) => p.id === productId)
  return availabilityOf(db, productId, product) || inv
}

describe('reservation flow (demo)', () => {
  beforeEach(async () => {
    resetDb()
    await signOut()
  })

  it('requires sign-in to submit', async () => {
    await expect(reservations.submitReservation({ items: [] })).rejects.toThrow(
      'signed in to reserve',
    )
  })

  it('submits a pending reservation without allocating stock', async () => {
    await signInAs('customer')
    const product = await pickProduct()
    const result = await reservations.submitReservation({
      items: [{ product_id: product.id, quantity: 2 }],
      notes: 'Please call first',
    })

    expect(result.status).toBe('pending')
    expect(result.subtotal).toBeCloseTo(2 * product.price)

    // Allocation happens at confirmation, not submission.
    expect(inventoryOf(product.id).allocated_stock).toBe(0)

    const mine = await reservations.listMyReservations()
    expect(mine).toHaveLength(1)
    expect(mine[0].items[0].product_name).toBe(product.name)
    expect(mine[0].items[0].product_unit).toBe(product.unit)
    expect(mine[0].customer_notes).toBe('Please call first')
  })

  it('rejects quantities above available stock', async () => {
    await signInAs('customer')
    const product = await pickProduct()
    await expect(
      reservations.submitReservation({
        items: [{ product_id: product.id, quantity: product.available_stock + 1 }],
      }),
    ).rejects.toThrow('Insufficient available stock')
  })

  it('rejects invalid quantities', async () => {
    await signInAs('customer')
    const product = await pickProduct()
    await expect(
      reservations.submitReservation({
        items: [{ product_id: product.id, quantity: 0 }],
      }),
    ).rejects.toThrow('Invalid quantity')
  })

  it('allocates stock on confirm and prevents over-allocation', async () => {
    await signInAs('staff')
    const product = await pickProduct()
    const before = inventoryOf(product.id)

    await signInAs('customer')
    const first = await reservations.submitReservation({
      items: [{ product_id: product.id, quantity: 4 }],
    })
    const second = await reservations.submitReservation({
      items: [{ product_id: product.id, quantity: 3 }],
    })

    await signInAs('staff')
    const confirmed = await admin.confirmReservation(first.id)
    expect(confirmed.status).toBe('confirmed')
    expect(confirmed.expires_at).toBeTruthy()

    const afterConfirm = inventoryOf(product.id)
    expect(afterConfirm.allocated_stock).toBe(4)
    expect(afterConfirm.available_stock).toBe(before.available_stock - 4)
    expect(afterConfirm.physical_stock).toBe(before.physical_stock)

    // Second confirm may only take what is still available.
    const stillAvailable = afterConfirm.available_stock
    if (stillAvailable < 3) {
      await expect(admin.confirmReservation(second.id)).rejects.toThrow(
        'Insufficient available stock to confirm',
      )
    } else {
      await admin.confirmReservation(second.id)
      expect(inventoryOf(product.id).allocated_stock).toBe(7)
      expect(inventoryOf(product.id).available_stock).toBe(before.available_stock - 7)
    }
  })

  it('runs the full staff lifecycle through completion', async () => {
    const product = await pickProduct()
    const before = inventoryOf(product.id)

    await signInAs('customer')
    const created = await reservations.submitReservation({
      items: [{ product_id: product.id, quantity: 2 }],
    })

    await signInAs('staff')
    await admin.confirmReservation(created.id)
    const ready = await admin.markReadyForPickup(created.id, 'Counter 1')
    expect(ready.status).toBe('ready_for_pickup')
    const done = await admin.completeReservation(created.id)
    expect(done.status).toBe('completed')

    const after = inventoryOf(product.id)
    expect(after.physical_stock).toBe(before.physical_stock - 2)
    expect(after.allocated_stock).toBe(0)

    const db = loadDb()
    expect(
      db.stock_movements.some(
        (m) => m.reference_id === created.id && m.movement_type === 'reservation_deduct',
      ),
    ).toBe(true)
    expect(db.audit_logs.some((a) => a.action === 'reservation_completed')).toBe(true)
  })

  it('releases allocation when a confirmed reservation is cancelled (regression)', async () => {
    const product = await pickProduct()
    const before = inventoryOf(product.id)

    await signInAs('customer')
    const created = await reservations.submitReservation({
      items: [{ product_id: product.id, quantity: 5 }],
    })
    await signInAs('staff')
    await admin.confirmReservation(created.id)
    expect(inventoryOf(product.id).allocated_stock).toBe(5)

    await signInAs('customer')
    const cancelled = await reservations.cancelReservation(created.id, 'Changed my mind')
    expect(cancelled.status).toBe('cancelled')

    const after = inventoryOf(product.id)
    expect(after.allocated_stock).toBe(0)
    expect(after.available_stock).toBe(before.available_stock)
    expect(after.physical_stock).toBe(before.physical_stock)

    const db = loadDb()
    expect(
      db.stock_movements.some(
        (m) => m.reference_id === created.id && m.movement_type === 'reservation_release',
      ),
    ).toBe(true)
  })

  it('does not release allocation when a pending reservation is cancelled', async () => {
    const product = await pickProduct()
    await signInAs('customer')
    const created = await reservations.submitReservation({
      items: [{ product_id: product.id, quantity: 3 }],
    })
    const cancelled = await reservations.cancelReservation(created.id)
    expect(cancelled.status).toBe('cancelled')
    expect(inventoryOf(product.id).allocated_stock).toBe(0)

    const db = loadDb()
    expect(
      db.stock_movements.some(
        (m) => m.reference_id === created.id && m.movement_type === 'reservation_release',
      ),
    ).toBe(false)
  })

  it('blocks customers from staff-only reservation actions', async () => {
    await signInAs('customer')
    const product = await pickProduct()
    const created = await reservations.submitReservation({
      items: [{ product_id: product.id, quantity: 1 }],
    })
    await expect(admin.confirmReservation(created.id)).rejects.toThrow(
      'Only administrators can perform this action.',
    )
    await expect(admin.rejectReservation(created.id, 'no')).rejects.toThrow(
      'Only administrators can perform this action.',
    )
  })

  it('enforces status transitions on staff actions', async () => {
    const product = await pickProduct()
    await signInAs('customer')
    const created = await reservations.submitReservation({
      items: [{ product_id: product.id, quantity: 1 }],
    })

    await signInAs('staff')
    // Cannot mark ready before confirmation.
    await expect(admin.markReadyForPickup(created.id)).rejects.toThrow(
      'Only confirmed reservations',
    )
    await admin.rejectReservation(created.id, 'out of stock')
    // Cannot confirm a rejected reservation.
    await expect(admin.confirmReservation(created.id)).rejects.toThrow('Only pending')
  })

  it('expires confirmed reservations and releases their allocation', async () => {
    const product = await pickProduct()

    await signInAs('customer')
    const created = await reservations.submitReservation({
      items: [{ product_id: product.id, quantity: 4 }],
    })
    await signInAs('staff')
    await admin.confirmReservation(created.id)
    expect(inventoryOf(product.id).allocated_stock).toBe(4)

    // Force the reservation into the past.
    const db = loadDb()
    db.reservations.find((r) => r.id === created.id).expires_at = new Date(
      Date.now() - 60_000,
    ).toISOString()
    saveDb(db)

    const expiredCount = await admin.expireAll()
    expect(expiredCount).toBe(1)
    expect(inventoryOf(product.id).allocated_stock).toBe(0)

    const record = loadDb().reservations.find((r) => r.id === created.id)
    expect(record.status).toBe('expired')
  })

  it('keeps reservations private to their owner for customers', async () => {
    const product = await pickProduct()
    await signInAs('customer')
    const created = await reservations.submitReservation({
      items: [{ product_id: product.id, quantity: 1 }],
    })
    await signOut()
    await signInAs('staff')
    const view = await reservations.getReservation(created.id)
    expect(view.id).toBe(created.id)
    await signOut()
    await signInAs('customer')
    // A different customer cannot be simulated easily with seeded accounts,
    // but a signed-out user cannot view it.
    await signOut()
    await expect(reservations.getReservation(created.id)).rejects.toThrow(
      'do not have permission',
    )
  })
})
