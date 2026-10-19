import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarCheck, Plus, XCircle } from 'lucide-react'
import { useMyReservations, useCancelReservation } from '../../hooks/useCustomerOrders.js'
import { useToast } from '../../context/ToastContext.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { StatusBadge } from '../../components/ui/Badge.jsx'
import { ConfirmDialog } from '../../components/ui/Modal.jsx'
import { EmptyState, ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { formatDateTime, formatPrice, relativeExpiry } from '../../utils/format.js'
import { errorMessage } from '../../services/errors.js'

const FILTERS = [
  { key: 'active', label: 'Active' },
  { key: 'history', label: 'History' },
  { key: 'all', label: 'All' },
]

const ACTIVE_STATUSES = ['pending', 'confirmed', 'ready_for_pickup']

function matchesFilter(reservation, filter) {
  if (filter === 'all') return true
  if (filter === 'active') return ACTIVE_STATUSES.includes(reservation.status)
  return !ACTIVE_STATUSES.includes(reservation.status)
}

export default function MyReservationsPage() {
  const toast = useToast()
  const { data: reservations, isLoading, isError, error, refetch } = useMyReservations()
  const cancelReservation = useCancelReservation()

  const [filter, setFilter] = useState('active')
  const [toCancel, setToCancel] = useState(null)

  const visible = useMemo(
    () => (reservations || []).filter((r) => matchesFilter(r, filter)),
    [reservations, filter],
  )

  async function handleCancel() {
    if (!toCancel) return
    try {
      await cancelReservation.mutateAsync({ id: toCancel.id, reason: '' })
      toast.info(`Reservation ${toCancel.reservation_number} cancelled.`)
      setToCancel(null)
      refetch()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">My Reservations</h1>
          <p className="mt-1 text-sm text-ink-600">
            Items you asked us to hold for pickup at the Tibanga store.
          </p>
        </div>
        <Link to="/products">
          <Button type="button" variant="outline">
            <Plus className="h-4 w-4" /> Reserve more
          </Button>
        </Link>
      </div>

      <div className="mt-5 flex gap-1 rounded-lg bg-ink-100 p-1">
        {FILTERS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === tab.key
                ? 'bg-white text-ink-900 shadow-sm'
                : 'text-ink-600 hover:text-ink-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {isLoading ? (
          <PageLoading label="Loading reservations..." />
        ) : isError ? (
          <ErrorState
            title="Could not load your reservations"
            description={error?.message}
            onRetry={refetch}
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title={filter === 'active' ? 'No active reservations' : 'Nothing here yet'}
            description={
              filter === 'active'
                ? 'When you reserve products, their status will appear here until pickup.'
                : 'Your completed, cancelled, or expired reservations will be listed here.'
            }
            action={
              filter === 'active' ? (
                <Link to="/products">
                  <Button type="button">
                    Browse products <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              ) : null
            }
          />
        ) : (
          <ul className="space-y-3">
            {visible.map((reservation) => {
              const canCancel = ACTIVE_STATUSES.includes(reservation.status)
              return (
                <li
                  key={reservation.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-200 bg-white p-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/reservations/${reservation.id}`}
                        className="font-semibold text-ink-900 hover:text-primary-700"
                      >
                        {reservation.reservation_number}
                      </Link>
                      <StatusBadge status={reservation.status} />
                    </div>
                    <p className="mt-1 text-xs text-ink-500">
                      {formatDateTime(reservation.created_at)} -{' '}
                      {reservation.items?.length || 0} product
                      {(reservation.items?.length || 0) === 1 ? '' : 's'}
                      {reservation.status === 'confirmed' && reservation.expires_at && (
                        <span className="ml-1 font-medium text-amber-700">
                          - {relativeExpiry(reservation.expires_at)}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-xs text-ink-500">Subtotal</p>
                      <p className="font-bold text-primary-700">
                        {formatPrice(reservation.subtotal)}
                      </p>
                    </div>
                    <Link to={`/reservations/${reservation.id}`}>
                      <Button type="button" variant="outline" size="sm">
                        View <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                    {canCancel && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setToCancel(reservation)}
                      >
                        <XCircle className="h-4 w-4" /> Cancel
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(toCancel)}
        onClose={() => setToCancel(null)}
        onConfirm={handleCancel}
        title="Cancel this reservation?"
        message={
          toCancel
            ? `Reservation ${toCancel.reservation_number} will be cancelled and any held stock released for other customers.`
            : ''
        }
        confirmLabel="Yes, cancel reservation"
        danger
        loading={cancelReservation.isPending}
      />
    </div>
  )
}
