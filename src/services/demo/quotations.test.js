import { beforeEach, describe, expect, it } from 'vitest'
import { createDemoQuotationApi } from './quotations.js'
import { createDemoAdminApi } from './admin.js'
import { resetDb } from './db.js'
import { pickProduct, signInAs, signOut } from '../../test/demo-helpers.js'

const quotations = createDemoQuotationApi()
const admin = createDemoAdminApi()

describe('quotation requests (demo)', () => {
  beforeEach(async () => {
    resetDb()
    await signOut()
  })

  it('requires sign-in to request a quotation', async () => {
    await expect(quotations.submitQuotation({ items: [] })).rejects.toThrow(
      'signed in to request a quotation',
    )
  })

  it('creates a pending quotation with computed totals and expiry', async () => {
    await signInAs('customer')
    const product = await pickProduct()
    const result = await quotations.submitQuotation({
      items: [{ product_id: product.id, quantity: 3 }],
      notes: 'Need delivery quote',
    })

    expect(result.status).toBe('pending')
    expect(result.total_amount).toBeCloseTo(3 * product.price)

    const mine = await quotations.listMyQuotations()
    expect(mine).toHaveLength(1)
    const view = mine[0]
    expect(view.expires_at).toBeTruthy()
    expect(new Date(view.expires_at).getTime()).toBeGreaterThan(Date.now())
    expect(view.items).toHaveLength(1)
    expect(view.items[0].product_name).toBe(product.name)
    expect(view.items[0].product_unit).toBe(product.unit)
    expect(view.customer_notes).toBe('Need delivery quote')
  })

  it('merges duplicate product lines and rejects invalid quantities', async () => {
    await signInAs('customer')
    const product = await pickProduct()
    const result = await quotations.submitQuotation({
      items: [
        { product_id: product.id, quantity: 2 },
        { product_id: product.id, quantity: 3 },
      ],
    })
    expect(result.total_amount).toBeCloseTo(5 * product.price)

    await expect(
      quotations.submitQuotation({
        items: [{ product_id: product.id, quantity: -1 }],
      }),
    ).rejects.toThrow('Invalid quantity')
  })

  it('lets the owner cancel a pending quotation only once', async () => {
    await signInAs('customer')
    const product = await pickProduct()
    const created = await quotations.submitQuotation({
      items: [{ product_id: product.id, quantity: 1 }],
    })

    const cancelled = await quotations.cancelQuotation(created.id)
    expect(cancelled.status).toBe('cancelled')

    await expect(quotations.cancelQuotation(created.id)).rejects.toThrow(
      'can no longer be cancelled',
    )
  })

  it('allows staff to view customer quotations', async () => {
    await signInAs('customer')
    const product = await pickProduct()
    const created = await quotations.submitQuotation({
      items: [{ product_id: product.id, quantity: 1 }],
    })

    await signOut()
    await signInAs('staff')
    const staffView = await quotations.getQuotation(created.id)
    expect(staffView.id).toBe(created.id)
  })

  it('supports staff pricing and status transitions', async () => {
    await signInAs('customer')
    const product = await pickProduct()
    const created = await quotations.submitQuotation({
      items: [{ product_id: product.id, quantity: 2 }],
    })
    await signOut()

    await signInAs('staff')
    const detail = await admin.adminGetQuotation(created.id)
    expect(detail.items).toHaveLength(1)
    expect(detail.items[0].product_name).toBe(product.name)

    const newPrice = 123.45
    const updated = await admin.adminUpdateQuotation({
      id: created.id,
      items: [
        {
          product_id: detail.items[0].product_id,
          quantity: 4,
          quoted_unit_price: newPrice,
        },
      ],
      notes: 'Bulk discount applied',
    })
    expect(updated.total_amount).toBeCloseTo(4 * newPrice)

    const ready = await admin.adminUpdateQuotation({
      id: created.id,
      status: 'quotation_ready',
    })
    expect(ready.status).toBe('quotation_ready')

    const accepted = await admin.adminUpdateQuotation({
      id: created.id,
      status: 'accepted',
    })
    expect(accepted.status).toBe('accepted')

    const rejected = await admin.adminUpdateQuotation({
      id: created.id,
      status: 'rejected',
    })
    expect(rejected.status).toBe('rejected')
  })

  it('rejects edits to closed quotations', async () => {
    await signInAs('customer')
    const product = await pickProduct()
    const created = await quotations.submitQuotation({
      items: [{ product_id: product.id, quantity: 1 }],
    })
    await quotations.cancelQuotation(created.id)
    await signOut()

    await signInAs('staff')
    await expect(
      admin.adminUpdateQuotation({ id: created.id, status: 'accepted' }),
    ).rejects.toThrow('closed and cannot be edited')
  })

  it('blocks customers from updating quotations', async () => {
    await signInAs('customer')
    const product = await pickProduct()
    const created = await quotations.submitQuotation({
      items: [{ product_id: product.id, quantity: 1 }],
    })
    await expect(
      admin.adminUpdateQuotation({ id: created.id, status: 'rejected' }),
    ).rejects.toThrow('Only administrators can perform this action.')
  })
})
