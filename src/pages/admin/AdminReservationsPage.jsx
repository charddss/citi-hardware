import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, CalendarCheck, Search } from 'lucide-react'
import { useAdminReservations } from '../../hooks/useAdmin.js'
import { Button } from '../../components/ui/Button.jsx'
import { StatusBadge } from '../../components/ui/Badge.jsx'
import { EmptyState, ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { Pagination } from '../../components/admin/Pagination.jsx'
import { formatDateTime, formatPrice, relativeExpiry } from '../../utils/format.js'

const STATUSES = [
  { value: '', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'ready_for_pickup', label: 'Ready for pickup' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'expired', label: 'Expired' },
]

export default function AdminReservationsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const status = searchParams.get('status') || ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const [searchDraft, setSearchDraft] = useState(searchParams.get('q') || '')

  const filters = { status, q: searchParams.get('q') || '', page, pageSize: 20 }
  const { data, isLoading, isError, error, refetch } = useAdminReservations(filters)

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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-ink-600">
            {isLoading ? 'Loading...' : `${data?.total ?? 0} reservation${(data?.total ?? 0) === 1 ? '' : 's'}`}
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            updateParams({ q: searchDraft.trim() })
          }}
          className="flex gap-2"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search number or customer..."
              aria-label="Search reservations"
              className="w-64 rounded-lg border border-ink-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
            />
          </div>
          <Button type="submit" variant="outline">
            Search
          </Button>
          <select
            value={status}
            onChange={(e) => updateParams({ status: e.target.value })}
            aria-label="Filter by status"
            className="rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm text-ink-700 focus:border-primary-500 focus:outline-none"
          >
            {STATUSES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </form>
      </div>

      <div className="mt-4">
        {isLoading ? (
          <PageLoading label="Loading reservations..." />
        ) : isError ? (
          <ErrorState
            title="Could not load reservations"
            description={error?.message}
            onRetry={refetch}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title="No reservations found"
            description="Customer reservation requests will appear here for confirmation and pickup handling."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-ink-200 bg-white">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-ink-200 bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
                  <th className="px-4 py-3">Reservation</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Placed</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Subtotal</th>
                  <th className="px-4 py-3">Hold</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((reservation) => (
                  <tr key={reservation.id} className="hover:bg-ink-50/60">
                    <td className="px-4 py-3 font-semibold text-ink-900">
                      {reservation.reservation_number}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink-800">
                        {reservation.customer_name || 'Customer'}
                      </p>
                      <p className="text-xs text-ink-500">{reservation.customer_email}</p>
                    </td>
                    <td className="px-4 py-3 text-ink-600">
                      {formatDateTime(reservation.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={reservation.status} />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-ink-900">
                      {formatPrice(reservation.subtotal)}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-500">
                      {reservation.status === 'confirmed' && reservation.expires_at
                        ? relativeExpiry(reservation.expires_at)
                        : '-'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/admin/reservations/${reservation.id}`}>
                        <Button type="button" variant="outline" size="sm">
                          Manage <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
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
