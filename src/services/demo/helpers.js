export function availabilityOf(db, productId, product) {
  const inv = db.inventory.find((i) => i.product_id === productId)
  const physical = inv?.physical_stock ?? 0
  const allocated = inv?.allocated_stock ?? 0
  const available = Math.max(physical - allocated, 0)
  const threshold = product?.low_stock_threshold ?? 5
  const stock_status =
    available <= 0 ? 'out_of_stock' : available <= threshold ? 'low_stock' : 'in_stock'
  return { physical_stock: physical, allocated_stock: allocated, available_stock: available, stock_status }
}

export function withAvailability(db, product) {
  if (!product) return null
  const avail = availabilityOf(db, product.id, product)
  const category = db.categories.find((c) => c.id === product.category_id) || null
  return {
    ...product,
    category_name: category?.name || '',
    available_stock: avail.available_stock,
    stock_status: avail.stock_status,
  }
}

export function delay(ms = 180) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function writeAudit(db, userId, action, entityType, entityId, details = {}) {
  db.audit_logs.unshift({
    id: `demo-audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    user_id: userId || null,
    action,
    entity_type: entityType,
    entity_id: String(entityId || ''),
    details,
    created_at: new Date().toISOString(),
  })
}

export function writeMovement(db, productId, type, quantity, prev, next, prevAlloc, nextAlloc, refType, refId, notes, by) {
  db.stock_movements.unshift({
    id: `demo-mv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    product_id: productId,
    movement_type: type,
    quantity,
    previous_stock: prev,
    new_stock: next,
    previous_allocated: prevAlloc,
    new_allocated: nextAlloc,
    reference_type: refType || '',
    reference_id: String(refId || ''),
    notes: notes || '',
    performed_by: by || null,
    created_at: new Date().toISOString(),
  })
}

export function genNumber(db, prefix) {
  const stamp = new Date()
  const y = stamp.getFullYear()
  const m = String(stamp.getMonth() + 1).padStart(2, '0')
  const d = String(stamp.getDate()).padStart(2, '0')
  let number
  do {
    const rand = Math.random().toString(36).slice(2, 8).toUpperCase()
    number = `${prefix}-${y}${m}${d}-${rand}`
  } while (
    db.quotations.some((q) => q.quotation_number === number) ||
    db.reservations.some((r) => r.reservation_number === number)
  )
  return number
}
