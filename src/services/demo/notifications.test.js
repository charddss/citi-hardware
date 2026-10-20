import { beforeEach, describe, expect, it } from 'vitest'
import { createDemoAdminApi } from './admin.js'
import { createDemoAuthApi } from './auth.js'
import { createDemoReservationApi } from './reservations.js'
import { loadDb, saveDb, resetDb } from './db.js'
import { pickProduct, signInAs, signOut } from '../../test/demo-helpers.js'

const adminApi = createDemoAdminApi()
const auth = createDemoAuthApi()
const reservations = createDemoReservationApi()

const ACCESS_CODE = 'CITIHARD2026'

async function createSecondAdmin() {
  await auth.signUp({
    fullName: 'Second Admin',
    email: 'test-admin2@example.test',
    password: 'Test1234!',
    phone: '09170000001',
    role: 'admin',
    accessCode: ACCESS_CODE,
  })
}

async function submitAsCustomer() {
  await signInAs('customer')
  const product = await pickProduct()
  const result = await reservations.submitReservation({
    items: [{ product_id: product.id, quantity: 1 }],
  })
  await signOut()
  return result
}

describe('admin reservation notifications (demo)', () => {
  beforeEach(async () => {
    resetDb()
    await signOut()
  })

  it('notifies every active admin when a customer reserves', async () => {
    await signInAs('admin')
    await createSecondAdmin()
    await signOut()
    const { reservation_number } = await submitAsCustomer()

    // Each admin only ever reads their own rows (RLS-scoped), so check both
    // accounts individually plus the total fan-out.
    await signInAs('admin')
    const first = await adminApi.listNotifications()
    expect(first.unread).toBe(1)
    expect(first.items).toHaveLength(1)
    expect(first.items[0].entity_type).toBe('reservation')
    expect(first.items[0].entity_id).toBeTruthy()
    expect(first.items[0].body).toContain(reservation_number)
    expect(first.items[0].read_at).toBe(null)
    await signOut()

    await signInAs('admin2')
    const second = await adminApi.listNotifications()
    expect(second.unread).toBe(1)
    expect(second.items[0].body).toContain(reservation_number)

    expect(loadDb().notifications).toHaveLength(2)
  })

  it('does not notify the submitting customer', async () => {
    await signInAs('admin')
    await signOut()
    await submitAsCustomer()

    await signInAs('customer')
    const { items, unread } = await adminApi.listNotifications()
    expect(unread).toBe(0)
    expect(items).toHaveLength(0)
  })

  it('does not notify an admin who submits their own reservation', async () => {
    await signInAs('admin')
    const product = await pickProduct()
    await reservations.submitReservation({
      items: [{ product_id: product.id, quantity: 1 }],
    })

    const { items, unread } = await adminApi.listNotifications()
    expect(unread).toBe(0)
    expect(items).toHaveLength(0)
  })

  it('skips inactive admins', async () => {
    await signInAs('admin')
    const { profile: firstAdmin } = await auth.getSession()
    await createSecondAdmin()
    const db = loadDb()
    db.profiles.find((p) => p.id === firstAdmin.id).is_active = false
    saveDb(db)
    await signOut()
    await submitAsCustomer()

    const adminRows = db.notifications.filter((n) => n.user_id === firstAdmin.id)
    expect(adminRows).toHaveLength(0)

    await signInAs('admin2')
    const { unread } = await adminApi.listNotifications()
    expect(unread).toBe(1)
  })

  it('marks notifications read individually and in bulk', async () => {
    await signInAs('admin')
    await signOut()
    await submitAsCustomer()
    await submitAsCustomer()

    await signInAs('admin')
    let state = await adminApi.listNotifications()
    expect(state.unread).toBe(2)

    const firstId = state.items[0].id
    await adminApi.markNotificationRead(firstId)
    state = await adminApi.listNotifications()
    expect(state.unread).toBe(1)
    expect(state.items.find((n) => n.id === firstId).read_at).toBeTruthy()

    await adminApi.markAllNotificationsRead()
    state = await adminApi.listNotifications()
    expect(state.unread).toBe(0)
    expect(state.items.every((n) => n.read_at)).toBe(true)
  })

  it('only lets a user mark their own notifications', async () => {
    await signInAs('admin')
    await signOut()
    await submitAsCustomer()

    await signInAs('admin')
    const { items } = await adminApi.listNotifications()
    expect(items).toHaveLength(1)
    await signOut()

    await signInAs('customer')
    await adminApi.markNotificationRead(items[0].id)
    await adminApi.markAllNotificationsRead()
    await signOut()

    await signInAs('admin')
    const after = await adminApi.listNotifications()
    expect(after.unread).toBe(1)
  })
})
