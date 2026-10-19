import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlarmClock,
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquare,
  PackageCheck,
  XCircle,
} from 'lucide-react'
import { useReservation, useCancelReservation } from '../../hooks/useCustomerOrders.js'
import { useToast } from '../../context/ToastContext.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { StatusBadge } from '../../components/ui/Badge.jsx'
import { ConfirmDialog } from '../../components/ui/Modal.jsx'
import { ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { formatDateTime, formatPrice, relativeExpiry } from '../../utils/format.js'
import { errorMessage } from '../../services/errors.js'

const GUIDANCE = {
  pending: 'Your reservation request is waiting for staff confirmation. Stock is not held yet.',
  confirmed: 'Your stock is being held. Pick up before the hold expires to complete your order.',
  ready_for_pickup: 'Everything is prepared - visit the store counter to collect your items.',
  completed: 'You have collected your items. Thank you for shopping at CitiHardware!',
  cancelled: 'This reservation was cancelled and any held stock was released.',
  expired: 'The hold expired before pickup, so the stock was released for other customers.',
  rejected: 'This reservation was declined. See the staff notes below for details.',
}

function stepsFor(status) {
  const steps = [
    { key: 'pending', label: 'Request submitted' },
    { key: 'confirmed', label: 'Stock confirmed & held' },
    { key: 'ready_for_pickup', label: 'Ready for pickup' },
    { key: 'completed', label: 'Picked up' },
  ]
  const order = ['pending', 'confirmed', 'ready_for_pickup', 'completed']
  if (['cancelled', 'expired', 'rejected'].includes(status)) {
    return { steps, index: -1, closed: true }
  }
  return { steps, index: order.indexOf(status), closed: false }
}

export default function ReservationDetailsPage() {
  const { id } = useParams()
  const toast = useToast()
  const { data: reservation, isLoading, isError, error, refetch } = useReservation(id)
  const cancelReservation = useCancelReservation()
  const [confirmOpen, setConfirmOpen] = useState(false)

  if (isLoading) return <PageLoading label="Loading reservation..." />
  if (isError || !reservation) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState
          title="Reservation not found"
          description={error?.message || 'This reservation may have been removed.'}
          onRetry={refetch}
        />
        <div className="mt-4 text-center">
          <Link to="/my-reservations" className="text-sm font-medium text-primary-700">
            Back to my reservations
          </Link>
        </div>
      </div>
    )
  }

  const canCancel = ['pending', 'confirmed', 'ready_for_pickup'].includes(reservation.status)
  const { steps, index, closed } = stepsFor(reservation.status)
  const items = reservation.items || []

  async function handleCancel() {
    try {
      await cancelReservation.mutateAsync({ id: reservation.id, reason: '' })
      toast.info('Reservation cancelled and held stock released.')
      setConfirmOpen(false)
      refetch()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link
        to="/my-reservations"
        className="inline-flex items-center gap-1 text-sm font-medium text-ink-500 hover:text-primary-700"
      >
        <ArrowLeft className="h-4 w-4" /> My reservations
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-ink-900 sm:text-2xl">
              {reservation.reservation_number}
            </h1>
            <StatusBadge status={reservation.status} />
          </div>
          <p className="mt-1 text-sm text-ink-500">
            Placed {formatDateTime(reservation.created_at)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide text-ink-500">Subtotal</p>
          <p className="text-2xl font-bold text-primary-700">{formatPrice(reservation.subtotal)}</p>
        </div>
      </div>

      <div
        className={`mt-4 rounded-xl border p-4 text-sm ${
          closed
            ? 'border-ink-200 bg-ink-50 text-ink-600'
            : reservation.status === 'ready_for_pickup'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : reservation.status === 'confirmed'
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-sky-200 bg-sky-50 text-sky-800'
        }`}
      >
        <p className="font-semibold">{GUIDANCE[reservation.status] || 'Reservation update.'}</p>
        {reservation.status === 'confirmed' && reservation.expires_at && (
          <p className="mt-1 flex items-center gap-1.5 text-amber-800">
            <AlarmClock className="h-4 w-4" />
            Hold {relativeExpiry(reservation.expires_at).toLowerCase()} (
            {formatDateTime(reservation.expires_at)})
          </p>
        )}
        {reservation.pickup_instructions && (
          <p className="mt-1 flex items-start gap-1.5">
            <MessageSquare className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{reservation.pickup_instructions}</span>
          </p>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-ink-900">Reserved items</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink-200 text-left text-xs uppercase tracking-wide text-ink-500">
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 pr-3 text-right">Qty</th>
                  <th className="py-2 pr-3 text-right">Unit price</th>
                  <th className="py-2 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-3">
                      <Link
                        to={`/products/${item.product_id}`}
                        className="font-medium text-ink-900 hover:text-primary-700"
                      >
                        {item.product_name}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3 text-right text-ink-600">{item.quantity}</td>
                    <td className="py-2.5 pr-3 text-right text-ink-600">
                      {formatPrice(item.unit_price_snapshot)}
                    </td>
                    <td className="py-2.5 text-right font-semibold text-ink-900">
                      {formatPrice(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-ink-200">
                  <td colSpan={3} className="py-2.5 text-right text-sm font-semibold text-ink-700">
                    Estimated total (pay in-store)
                  </td>
                  <td className="py-2.5 text-right text-base font-bold text-primary-700">
                    {formatPrice(reservation.subtotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {reservation.customer_notes && (
            <div className="mt-4 rounded-lg bg-ink-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
                Your notes
              </p>
              <p className="mt-1 whitespace-pre-line text-sm text-ink-700">
                {reservation.customer_notes}
              </p>
            </div>
          )}

          {reservation.administrator_notes && (
            <div className="mt-3 rounded-lg border border-primary-100 bg-primary-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">
                Notes from CitiHardware
              </p>
              <p className="mt-1 whitespace-pre-line text-sm text-ink-800">
                {reservation.administrator_notes}
              </p>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-xl border border-ink-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-ink-900">Progress</h2>
            <ol className="mt-3 space-y-3">
              {steps.map((step, stepIndex) => {
                const done = stepIndex <= index && !closed
                const active = stepIndex === index && !closed
                return (
                  <li key={step.key} className="flex items-center gap-2.5 text-sm">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                        done
                          ? 'bg-primary-600 text-white'
                          : 'border border-ink-300 bg-white text-ink-400'
                      } ${active ? 'ring-2 ring-primary-200' : ''}`}
                    >
                      {done ? <CheckCircle2 className="h-4 w-4" /> : <Clock className="h-3.5 w-3.5" />}
                    </span>
                    <span className={active ? 'font-semibold text-ink-900' : 'text-ink-600'}>
                      {step.label}
                    </span>
                  </li>
                )
              })}
            </ol>
            {closed && (
              <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-primary-700">
                <XCircle className="h-4 w-4" /> Closed - {reservation.status}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-ink-200 bg-white p-5 text-sm text-ink-600">
            <p className="flex items-center gap-1.5 font-semibold text-ink-900">
              <PackageCheck className="h-4 w-4" /> Details
            </p>
            <dl className="mt-2 space-y-1.5">
              <div className="flex justify-between gap-2">
                <dt>Products</dt>
                <dd className="font-medium text-ink-900">{items.length}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Created</dt>
                <dd className="font-medium text-ink-900">
                  {formatDateTime(reservation.created_at)}
                </dd>
              </div>
              {reservation.confirmed_at && (
                <div className="flex justify-between gap-2">
                  <dt>Confirmed</dt>
                  <dd className="font-medium text-ink-900">
                    {formatDateTime(reservation.confirmed_at)}
                  </dd>
                </div>
              )}
              {reservation.expires_at && reservation.status === 'confirmed' && (
                <div className="flex justify-between gap-2">
                  <dt>Hold expires</dt>
                  <dd className="font-medium text-amber-700">
                    {formatDateTime(reservation.expires_at)}
                  </dd>
                </div>
              )}
              {reservation.completed_at && (
                <div className="flex justify-between gap-2">
                  <dt>Picked up</dt>
                  <dd className="font-medium text-ink-900">
                    {formatDateTime(reservation.completed_at)}
                  </dd>
                </div>
              )}
            </dl>

            <Link
              to="/store-location"
              className="mt-3 flex items-center gap-1.5 text-xs font-medium text-primary-700 hover:text-primary-800"
            >
              <MapPin className="h-3.5 w-3.5" /> Store location & directions
            </Link>

            {canCancel && (
              <Button
                type="button"
                variant="danger"
                className="mt-4 w-full"
                onClick={() => setConfirmOpen(true)}
              >
                Cancel reservation
              </Button>
            )}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleCancel}
        title="Cancel this reservation?"
        message="Any stock held for you will be released for other customers. You can reserve again later."
        confirmLabel="Yes, cancel reservation"
        danger
        loading={cancelReservation.isPending}
      />
    </div>
  )
}
