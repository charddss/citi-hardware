import { loadDb, saveDb, getSettingInt, demoSessionUserId } from './db.js'
import { delay, genNumber, writeAudit } from './helpers.js'

function quotationView(db, quotation, includeItems = false) {
  if (!quotation) return null
  const view = { ...quotation }
  delete view.password
  if (includeItems) {
    view.items = db.quotation_items
      .filter((i) => i.quotation_id === quotation.id)
      .map((item) => {
        const product = db.products.find((p) => p.id === item.product_id)
        return {
          ...item,
          product_name: item.product_name || product?.name || 'Product',
          product_unit: product?.unit || '',
          product_image: product?.image_url || '',
        }
      })
  }
  return view
}

export function createDemoQuotationApi() {
  return {
    async submitQuotation({ items, notes = '' }) {
      const userId = demoSessionUserId()
      await delay(300)
      const db = loadDb()
      if (!userId) throw new Error('You must be signed in to request a quotation.')
      if (!items?.length) throw new Error('Quotation request must contain at least one product.')
      const profile = db.profiles.find((p) => p.id === userId)
      if (!profile) throw new Error('Your customer profile was not found. Please sign in again.')

      const id = `demo-qt-${Date.now()}`
      const now = new Date().toISOString()
      const expiryDays = getSettingInt(db, 'quotation_expiry_days', 7)
      const quotation = {
        id,
        quotation_number: genNumber(db, 'QT'),
        customer_id: userId,
        status: 'pending',
        customer_notes: notes,
        administrator_notes: '',
        customer_name: profile.full_name,
        customer_email: profile.email,
        customer_phone: profile.phone,
        subtotal: 0,
        total_amount: 0,
        created_at: now,
        updated_at: now,
        expires_at: new Date(Date.now() + expiryDays * 86400_000).toISOString(),
      }
      db.quotations.unshift(quotation)

      let total = 0
      const merged = new Map()
      for (const line of items) {
        const qty = Number(line.quantity)
        if (!Number.isFinite(qty) || qty <= 0) throw new Error('Invalid quantity for a selected product.')
        const product = db.products.find((p) => p.id === line.product_id && p.is_active)
        if (!product) throw new Error('One of the selected products is unavailable.')
        merged.set(product.id, (merged.get(product.id) || 0) + qty)
      }
      merged.forEach((qty, productId) => {
        const product = db.products.find((p) => p.id === productId)
        const subtotal = qty * product.price
        total += subtotal
        db.quotation_items.push({
          id: `demo-qi-${Math.random().toString(36).slice(2)}`,
          quotation_id: id,
          product_id: productId,
          product_name: product.name,
          quantity: qty,
          quoted_unit_price: product.price,
          subtotal,
        })
      })
      quotation.subtotal = total
      quotation.total_amount = total
      saveDb(db)
      writeAudit(db, userId, 'quotation_submitted', 'quotation', id, { number: quotation.quotation_number })
      saveDb(db)
      return { id, quotation_number: quotation.quotation_number, status: quotation.status, total_amount: total }
    },

    async listMyQuotations() {
      const userId = demoSessionUserId()
      await delay()
      const db = loadDb()
      return db.quotations
        .filter((q) => q.customer_id === userId)
        .map((q) => quotationView(db, q, true))
    },

    async getQuotation(id) {
      const userId = demoSessionUserId()
      await delay()
      const db = loadDb()
      const quotation = db.quotations.find((q) => q.id === id)
      if (!quotation) throw new Error('Quotation not found.')
      const profile = db.profiles.find((p) => p.id === userId)
      const staff = profile?.role === 'admin' || profile?.role === 'staff'
      if (quotation.customer_id !== userId && !staff) {
        throw new Error('You do not have permission to view this quotation.')
      }
      return quotationView(db, quotation, true)
    },

    async cancelQuotation(id) {
      const userId = demoSessionUserId()
      await delay(250)
      const db = loadDb()
      const quotation = db.quotations.find((q) => q.id === id && q.customer_id === userId)
      if (!quotation) throw new Error('Quotation not found.')
      if (!['pending', 'under_review'].includes(quotation.status)) {
        throw new Error('This quotation can no longer be cancelled.')
      }
      quotation.status = 'cancelled'
      quotation.updated_at = new Date().toISOString()
      writeAudit(db, userId, 'quotation_cancelled', 'quotation', id, { number: quotation.quotation_number })
      saveDb(db)
      return { id, status: quotation.status }
    },

    _view: quotationView,
  }
}
