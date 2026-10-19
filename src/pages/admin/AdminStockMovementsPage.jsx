import { Link, useSearchParams } from 'react-router-dom'
import { History } from 'lucide-react'
import { useMovements } from '../../hooks/useAdmin.js'
import { Button } from '../../components/ui/Button.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { EmptyState, ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { Pagination } from '../../components/admin/Pagination.jsx'
import { formatDateTime } from '../../utils/format.js'

const MOVEMENT_TYPES = [
  { value: '', label: 'All movement types' },
  { value: 'stock_in', label: 'Stock in', tone: 'success' },
  { value: 'stock_out', label: 'Stock out', tone: 'warning' },
  { value: 'adjustment', label: 'Adjustment', tone: 'info' },
  { value: 'reservation_allocate', label: 'Reservation allocated', tone: 'neutral' },
  { value: 'reservation_release', label: 'Reservation released', tone: 'neutral' },
  { value: 'reservation_deduct', label: 'Reservation collected', tone: 'dark' },
]

const TYPE_MAP = Object.fromEntries(MOVEMENT_TYPES.filter((t) => t.value).map((t) => [t.value, t]))

export default function AdminStockMovementsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const type = searchParams.get('type') || ''
  const productId = searchParams.get('product') || ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const filters = { type, product_id: productId, page, pageSize: 20 }
  const { data, isLoading, isError, error, refetch } = useMovements(filters)

  function updateParams(patch) {
    const next = new URLSearchParams(searchParams)
    Object.entries(patch).forEach(([key, value]) => {
      if (value === '' || value == null) next.delete(key)
      else next.set(key, String(value))
    })
    if (!('page' in patch)) next.delete('page')
    setSearchParams(next, { replace: true })
  }

  const items = data?.items || []

  return (
    <div>
      <Link
        to="/admin/inventory"
        className="inline-flex items-center gap-1 text-sm font-medium text-ink-500 hover:text-primary-700"
      >
        <History className="h-4 w-4" /> Inventory
      </Link>
      <h1 className="mt-3 text-xl font-bold text-ink-900">Stock movement history</h1>
      <p className="mt-1 text-sm text-ink-500">
        Every stock change: manual movements and reservation activity (allocate, release, collect).
      </p>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-ink-600">
          {isLoading
            ? 'Loading...'
            : `${data?.total ?? 0} movement${(data?.total ?? 0) === 1 ? '' : 's'}`}
        </p>
        <div className="flex flex-wrap gap-2">
          <select
            value={type}
            onChange={(e) => updateParams({ type: e.target.value })}
            aria-label="Filter by movement type"
            className="rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm text-ink-700 focus:border-primary-500 focus:outline-none"
          >
            {MOVEMENT_TYPES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {productId && (
            <Button type="button" variant="outline" onClick={() => updateParams({ product: '' })}>
              Clear product filter
            </Button>
          )}
        </div>
      </div>

      <div className="mt-4">
        {isLoading ? (
          <PageLoading label="Loading movements..." />
        ) : isError ? (
          <ErrorState
            title="Could not load movements"
            description={error?.message}
            onRetry={refetch}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={History}
            title="No stock movements"
            description="Stock movements appear when staff receive stock, adjust counts, or customers collect reservations."
            action={
              <Link to="/admin/inventory">
                <Button type="button" variant="outline">
                  Go to inventory
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-ink-200 bg-white">
            <table className="w-full min-w-[940px] text-sm">
              <thead>
                <tr className="border-b border-ink-200 bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
                  <th className="px-4 py-3">When</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Stock (before → after)</th>
                  <th className="px-4 py-3 text-right">Allocated</th>
                  <th className="px-4 py-3">By / reference</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((movement) => {
                  const typeMeta = TYPE_MAP[movement.movement_type]
                  const stockDelta = movement.new_stock - movement.previous_stock
                  return (
                    <tr key={movement.id} className="hover:bg-ink-50/60">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-500">
                        {formatDateTime(movement.created_at)}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink-900">{movement.product_name}</td>
                      <td className="px-4 py-3">
                        <Badge tone={typeMeta?.tone || 'neutral'}>
                          {typeMeta?.label || movement.movement_type}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-ink-900">
                        {movement.quantity}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-ink-500">{movement.previous_stock}</span>
                        <span className="text-ink-400"> → </span>
                        <span className="font-semibold text-ink-900">{movement.new_stock}</span>
                        <span
                          className={`ml-1 text-xs font-bold ${
                            stockDelta > 0
                              ? 'text-emerald-700'
                              : stockDelta < 0
                                ? 'text-primary-700'
                                : 'text-ink-400'
                          }`}
                        >
                          {stockDelta > 0 ? `+${stockDelta}` : stockDelta}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-ink-600">
                        {movement.previous_allocated} → {movement.new_allocated}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-medium text-ink-800">
                          {movement.performed_by_name || 'System'}
                        </p>
                        {movement.reference_type && (
                          <p className="text-ink-400">
                            {movement.reference_type}
                            {movement.reference_id ? ` #${movement.reference_id.slice(0, 8)}` : ''}
                          </p>
                        )}
                      </td>
                      <td className="max-w-[200px] px-4 py-3 text-xs text-ink-500">
                        {movement.notes || '-'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <div className="px-4 pb-4">
              <Pagination
                page={data?.page || page}
                total={data?.total || 0}
                pageSize={data?.pageSize || 20}
                onPage={(next) => updateParams({ page: next })}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
