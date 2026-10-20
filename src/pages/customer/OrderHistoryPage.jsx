import { Link } from 'react-router-dom'
import { ArrowRight, CalendarCheck, History } from 'lucide-react'
import { useMyReservations } from '../../hooks/useCustomerOrders.js'
import { Button } from '../../components/ui/Button.jsx'
import { StatusBadge } from '../../components/ui/Badge.jsx'
import { EmptyState, ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { formatDateTime, formatPrice } from '../../utils/format.js'

const DONE_RESERVATION_STATUSES = ['completed', 'cancelled', 'expired', 'rejected']

export default function OrderHistoryPage() {
  const reservationsQuery = useMyReservations()

  const doneReservations = (reservationsQuery.data || []).filter((r) =>
    DONE_RESERVATION_STATUSES.includes(r.status),
  )

  const { isLoading, isError, error, refetch } = reservationsQuery

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-2">
        <History className="h-6 w-6 text-primary-700" />
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Order History</h1>
          <p className="mt-1 text-sm text-ink-600">
            Past reservations - completed, cancelled, or closed.
          </p>
        </div>
      </div>

      <div className="mt-6">
        {isLoading ? (
          <PageLoading label="Loading history..." />
        ) : isError ? (
          <ErrorState
            title="Could not load your history"
            description={error?.message}
            onRetry={refetch}
          />
        ) : doneReservations.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title="No history yet"
            description="Completed and past reservations will appear here."
            action={
              <Link to="/products">
                <Button type="button">
                  Browse products <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            }
          />
        ) : (
          <section>
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink-900">
              <CalendarCheck className="h-4 w-4" /> Reservations
            </h2>
            <ul className="mt-3 space-y-3">
              {doneReservations.map((reservation) => (
                <li key={reservation.id}>
                  <Link
                    to={`/reservations/${reservation.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-200 bg-white p-4 hover:shadow-sm"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink-900">
                          {reservation.reservation_number}
                        </span>
                        <StatusBadge status={reservation.status} />
                      </div>
                      <p className="mt-1 text-xs text-ink-500">
                        {formatDateTime(
                          reservation.completed_at ||
                            reservation.cancelled_at ||
                            reservation.created_at,
                        )}{' '}
                        - {reservation.items?.length || 0} product
                        {(reservation.items?.length || 0) === 1 ? '' : 's'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-primary-700">
                        {formatPrice(reservation.subtotal)}
                      </span>
                      <ArrowRight className="h-4 w-4 text-ink-400" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
