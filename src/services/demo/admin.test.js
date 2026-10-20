import { beforeEach, describe, expect, it } from 'vitest'
import { createDemoAdminApi } from './admin.js'
import { resetDb, loadDb, saveDb } from './db.js'
import { pickProduct, signInAs, signOut } from '../../test/demo-helpers.js'

const admin = createDemoAdminApi()

describe('admin guards (demo)', () => {
  beforeEach(async () => {
    resetDb()
    await signOut()
  })

  it('blocks anonymous users from admin endpoints', async () => {
    await expect(admin.listInventory()).rejects.toThrow('signed in as an administrator')
    await expect(admin.listCustomers()).rejects.toThrow('signed in as an administrator')
  })

  it('blocks customers from admin endpoints', async () => {
    await signInAs('customer')
    await expect(admin.listInventory()).rejects.toThrow(
      'Only administrators can perform this action.',
    )
  })

  it('allows admins to list inventory and customers', async () => {
    await signInAs('admin')
    const inventory = await admin.listInventory({ pageSize: 5 })
    expect(inventory.items.length).toBeGreaterThan(0)
    expect(inventory.items[0]).toHaveProperty('stock_status')

    const customers = await admin.listCustomers({ pageSize: 5 })
    expect(customers.total).toBeGreaterThan(0)
    expect(customers.items[0]).not.toHaveProperty('password')
  })
})

describe('inventory movements (demo)', () => {
  beforeEach(async () => {
    resetDb()
    await signOut()
    await signInAs('admin')
  })

  it('receives stock and records a movement', async () => {
    const product = await pickProduct()
    const before = loadDb().inventory.find((i) => i.product_id === product.id).physical_stock
    const result = await admin.stockMove({
      product_id: product.id,
      type: 'stock_in',
      quantity: 10,
      notes: 'Delivery',
    })
    expect(result.physical_stock).toBe(before + 10)

    const db = loadDb()
    const movement = db.stock_movements.find(
      (m) => m.product_id === product.id && m.movement_type === 'stock_in',
    )
    expect(movement.notes).toBe('Delivery')
  })

  it('rejects deductions beyond unallocated stock', async () => {
    const product = await pickProduct()
    const db = loadDb()
    const inv = db.inventory.find((i) => i.product_id === product.id)
    const unallocated = inv.physical_stock - inv.allocated_stock

    await expect(
      admin.stockMove({
        product_id: product.id,
        type: 'stock_out',
        quantity: unallocated + 1,
      }),
    ).rejects.toThrow('unallocated')

    const ok = await admin.stockMove({
      product_id: product.id,
      type: 'stock_out',
      quantity: 2,
    })
    expect(ok.physical_stock).toBe(inv.physical_stock - 2)
  })

  it('rejects adjustments that would go negative', async () => {
    const product = await pickProduct()
    const physical = loadDb().inventory.find((i) => i.product_id === product.id).physical_stock
    await expect(
      admin.stockMove({
        product_id: product.id,
        type: 'adjustment',
        quantity: -(physical + 100),
      }),
    ).rejects.toThrow('negative')
  })

  it('filters inventory by availability with correct totals', async () => {
    const product = await pickProduct()
    const db = loadDb()
    const inv = db.inventory.find((i) => i.product_id === product.id)
    inv.physical_stock = 0
    inv.allocated_stock = 0
    saveDb(db)

    const out = await admin.listInventory({ availability: 'out_of_stock', pageSize: 100 })
    expect(out.items.every((p) => p.stock_status === 'out_of_stock')).toBe(true)
    expect(out.total).toBe(out.items.length)
    expect(out.items.some((p) => p.id === product.id)).toBe(true)
  })
})

describe('roles and settings (demo)', () => {
  beforeEach(async () => {
    resetDb()
    await signOut()
  })

  it('requires admin to change roles', async () => {
    const { profile: customer } = await signInAs('customer')
    await expect(admin.setUserRole(customer.id, 'admin')).rejects.toThrow(
      'Only administrators can perform this action.',
    )

    await signOut()
    await signInAs('admin')
    const result = await admin.setUserRole(customer.id, 'admin')
    expect(result.role).toBe('admin')

    await expect(admin.setUserRole(customer.id, 'superuser')).rejects.toThrow('Invalid role')
    await expect(admin.setUserRole(customer.id, 'staff')).rejects.toThrow('Invalid role')
  })

  it('requires admin to change settings', async () => {
    await signInAs('customer')
    await expect(admin.updateSettings({ store_name: 'Nope' })).rejects.toThrow(
      'Only administrators can change store settings.',
    )

    await signOut()
    await signInAs('admin')
    const saved = await admin.updateSettings({
      store_name: 'CitiHardware Test Branch',
      reservation_expiration_hours: '24',
    })
    expect(saved.store_name).toBe('CitiHardware Test Branch')
    expect(saved.reservation_expiration_hours).toBe('24')
    expect(loadDb().settings.store_name).toBe('CitiHardware Test Branch')
  })

  it('can archive and fetch inactive products through the admin API', async () => {
    const product = await pickProduct()
    await signInAs('admin')
    await admin.setProductActive(product.id, false)

    const archived = await admin.getProductAdmin(product.id)
    expect(archived.is_active).toBe(false)

    const listed = await admin.listProductsAdmin({ active: 'archived', pageSize: 50 })
    expect(listed.items.some((p) => p.id === product.id)).toBe(true)

    const activeOnly = await admin.listProductsAdmin({ active: 'active', pageSize: 100 })
    expect(activeOnly.items.some((p) => p.id === product.id)).toBe(false)
  })
})
