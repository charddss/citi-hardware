const TONES = {
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  warning: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  danger: 'bg-primary-50 text-primary-700 ring-primary-600/20',
  info: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  neutral: 'bg-ink-100 text-ink-700 ring-ink-500/20',
  dark: 'bg-ink-800 text-white ring-ink-800/20',
}

export function Badge({ tone = 'neutral', children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONES[tone] || TONES.neutral} ${className}`}
    >
      {children}
    </span>
  )
}

const STATUS_TONES = {
  pending: 'warning',
  under_review: 'info',
  quotation_ready: 'info',
  accepted: 'success',
  confirmed: 'success',
  ready_for_pickup: 'dark',
  completed: 'success',
  rejected: 'danger',
  cancelled: 'neutral',
  expired: 'danger',
  in_stock: 'success',
  low_stock: 'warning',
  out_of_stock: 'danger',
  active: 'success',
  archived: 'neutral',
}

const STATUS_LABELS = {
  pending: 'Pending',
  under_review: 'Under Review',
  quotation_ready: 'Quotation Ready',
  accepted: 'Accepted',
  confirmed: 'Confirmed',
  ready_for_pickup: 'Ready for Pickup',
  completed: 'Completed',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  expired: 'Expired',
  in_stock: 'In Stock',
  low_stock: 'Low Stock',
  out_of_stock: 'Out of Stock',
  active: 'Active',
  archived: 'Archived',
}

export function StatusBadge({ status, className = '' }) {
  if (!status) return null
  return (
    <Badge tone={STATUS_TONES[status] || 'neutral'} className={className}>
      {STATUS_LABELS[status] || status}
    </Badge>
  )
}
