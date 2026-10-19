import { ChevronLeft, ChevronRight } from 'lucide-react'
import { buttonClasses } from '../ui/Button.jsx'

export function Pagination({ page, total, pageSize, onPage, className = '' }) {
  const totalPages = Math.max(1, Math.ceil((total || 0) / (pageSize || 20)))
  if (totalPages <= 1) return null
  return (
    <nav
      className={`mt-4 flex items-center justify-between gap-3 text-sm ${className}`}
      aria-label="Pagination"
    >
      <button
        type="button"
        className={buttonClasses({ variant: 'outline', size: 'sm' })}
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        <ChevronLeft className="h-4 w-4" /> Prev
      </button>
      <span className="text-ink-600">
        Page {page} of {totalPages} - {total} record{total === 1 ? '' : 's'}
      </span>
      <button
        type="button"
        className={buttonClasses({ variant: 'outline', size: 'sm' })}
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
      >
        Next <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  )
}
