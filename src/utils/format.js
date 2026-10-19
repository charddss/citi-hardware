const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 2,
})

export function formatPrice(value) {
  const n = Number(value)
  return peso.format(Number.isFinite(n) ? n : 0)
}

export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })
}

export function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function relativeExpiry(value) {
  if (!value) return ''
  const ms = new Date(value).getTime() - Date.now()
  if (Number.isNaN(ms)) return ''
  if (ms <= 0) return 'Expired'
  const hours = Math.floor(ms / 3600_000)
  if (hours >= 48) return `Expires in ${Math.floor(hours / 24)} days`
  if (hours >= 1) return `Expires in ${hours}h`
  return `Expires in ${Math.max(1, Math.floor(ms / 60_000))}m`
}

export function parsePromotions(raw) {
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}
