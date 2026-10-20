import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlarmClock,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  PackageCheck,
  Phone,
  Truck,
} from 'lucide-react'
import {
  useAdminReservation,
  useConfirmReservation,
  useRejectReservation,
  useMarkReadyForPickup,
  useCompleteReservation,
  useAdminCancelReservation,
} from '../../hooks/useAdmin.js'
import { useToast } from '../../context/ToastContext.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { StatusBadge } from '../../components/ui/Badge.jsx'
import { Modal } from '../../components/ui/Modal.jsx'
import { Textarea } from '../../components/ui/FormFields.jsx'
import { ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { formatDateTime, formatPrice, relativeExpiry } from '../../utils/format.js'
import { errorMessage } from '../../services/errors.js'

const GUIDANCE = {
  pending: 'Confirm to hold the stock for this customer (hold window starts), reject to decline, or cancel.',
  confirmed: 'Stock is held. Mark ready when prepared, complete when collected, or cancel to release stock.',
  ready_for_pickup: 'Items are prepared - complete the reservation when the customer collects and pays.',
  completed: 'This reservation is closed - items were collected.',
  cancelled: 'This reservation was cancelled and held stock was released.',
  expired: 'The hold expired automatically and stock was released.',
  rejected: 'This request was declined. The customer can see your reason.',
}

export default function AdminReservationDetailsPage() {
  const { id } = useParams()
  const toast = useToast()
  const { data: reservation, isLoading, isError, error, refetch } = useAdminReservation(id)

  const confirmAction = useConfirmReservation()
  const rejectAction = useRejectReservation()
  const readyAction = useMarkReadyForPickup()
  const completeAction = useCompleteReservation()
  const cancelAction = useAdminCancelReservation()

  const [prompt, setPrompt] = useState(null)
  const [inputValue, setInputValue] = useState('')

  const pending = confirmAction.isPending || rejectAction.isPending || readyAction.isPending || completeAction.isPending || cancelAction.isPending

  if (isLoading) return <PageLoading label="Loading reservation..." />
  if (isError || !reservation) {
    return (
      <div className="mx-auto max-w-3xl">
        <ErrorState
          title="Reservation not found"
          description={error?.message}
          onRetry={refetch}
        />
        <div className="mt-4 text-center">
          <Link to="/admin/reservations" className="text-sm font-medium text-primary-700">
            Back to reservations
          </Link>
        </div>
      </div>
    )
  }

  const status = reservation.status
  const items = reservation.items || []

  function openAction(config) {
    setInputValue('')
    setPrompt(config)
  }

  async function runAction() {
    if (!prompt) return
    try {
      await prompt.run(inputValue.trim())
      toast.success(prompt.successMessage)
      setPrompt(null)
      refetch()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const actions = []
  if (status === 'pending') {
    actions.push({
      key: 'confirm',
      label: 'Confirm reservation',
      icon: CheckCircle2,
      variant: 'primary',
      onClick: () =>
        openAction({
          title: 'Confirm this reservation?',
          message:
            'Stock will be allocated and held for the customer for the configured hold window. The customer sees the confirmation.',
          fieldLabel: '',
          successMessage: 'Reservation confirmed and stock allocated.',
          run: async () => {
            await confirmAction.mutateAsync(reservation.id)
          },
        }),
    })
    actions.push({
      key: 'reject',
      label: 'Reject',
      icon: Ban,
      variant: 'danger',
      onClick: () =>
        openAction({
          title: 'Reject this request?',
          message: 'The customer will see the reservation as rejected along with your reason.',
          fieldLabel: 'Reason (shown to customer)',
          placeholder: 'e.g. Items are no longer available this week.',
          required: true,
          danger: true,
          successMessage: 'Reservation rejected.',
          run: async (reason) => {
            await rejectAction.mutateAsync({ id: reservation.id, reason })
          },
        }),
    })
  }
  if (status === 'confirmed') {
    actions.push({
      key: 'ready',
      label: 'Mark ready for pickup',
      icon: Truck,
      variant: 'primary',
      onClick: () =>
        openAction({
          title: 'Mark as ready for pickup?',
          message: 'Optionally add pickup instructions for the customer.',
          fieldLabel: 'Pickup instructions (optional)',
          placeholder: 'e.g. Proceed to counter 2; bring a valid ID.',
          successMessage: 'Reservation marked ready for pickup.',
          run: async (instructions) => {
            await readyAction.mutateAsync({ id: reservation.id, instructions })
          },
        }),
    })
    actions.push({
      key: 'complete',
      label: 'Complete now',
      icon: PackageCheck,
      variant: 'success',
      onClick: () =>
        openAction({
          title: 'Complete this reservation?',
          message:
            'Physical stock will be deducted and the hold released. Do this only when items are handed to the customer and payment is collected.',
          fieldLabel: '',
          successMessage: 'Reservation completed and stock deducted.',
          run: async () => {
            await completeAction.mutateAsync(reservation.id)
          },
        }),
    })
  }
  if (status === 'ready_for_pickup') {
    actions.push({
      key: 'complete',
      label: 'Complete pickup',
      icon: PackageCheck,
      variant: 'success',
      onClick: () =>
        openAction({
          title: 'Complete this reservation?',
          message:
            'Physical stock will be deducted and the hold released. Confirm the customer has collected and paid.',
          fieldLabel: '',
          successMessage: 'Reservation completed and stock deducted.',
          run: async () => {
            await completeAction.mutateAsync(reservation.id)
          },
        }),
    })
  }
  if (['pending', 'confirmed', 'ready_for_pickup'].includes(status)) {
    actions.push({
      key: 'cancel',
      label: 'Cancel',
      icon: Ban,
      variant: 'outline',
      onClick: () =>
        openAction({
          title: 'Cancel this reservation?',
          message:
            'Any held stock is released. Add a reason for the audit trail (visible to administrators, optionally to the customer).',
          fieldLabel: 'Reason (optional)',
          placeholder: 'e.g. Customer requested cancellation.',
          successMessage: 'Reservation cancelled and stock released.',
          run: async (reason) => {
            await cancelAction.mutateAsync({ id: reservation.id, reason })
          },
        }),
    })
  }

  return (
    <div>
      <Link
        to="/admin/reservations"
        className="inline-flex items-center gap-1 text-sm font-medium text-ink-500 hover:text-primary-700"
      >
        <ArrowLeft className="h-4 w-4" /> Reservations
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-ink-900">{reservation.reservation_number}</h1>
            <StatusBadge status={status} />
          </div>
          <p className="mt-1 text-sm text-ink-500">
            Placed {formatDateTime(reservation.created_at)} by{' '}
            {reservation.customer_name || 'customer'}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide text-ink-500">Subtotal</p>
          <p className="text-2xl font-bold text-primary-700">{formatPrice(reservation.subtotal)}</p>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-ink-200 bg-white p-4 text-sm text-ink-700">
        <p className="font-semibold">{GUIDANCE[status] || ''}</p>
        {status === 'confirmed' && reservation.expires_at && (
          <p className="mt-1 flex items-center gap-1.5 text-amber-700">
            <AlarmClock className="h-4 w-4" />
            Hold {relativeExpiry(reservation.expires_at).toLowerCase()} (
            {formatDateTime(reservation.expires_at)})
          </p>
        )}
      </div>

      {actions.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {actions.map((action) => (
            <Button
              key={action.key}
              type="button"
              variant={action.variant}
              onClick={action.onClick}
              disabled={pending}
            >
              <action.icon className="h-4 w-4" /> {action.label}
            </Button>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-ink-900">Items</h2>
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
                        to={`/admin/products`}
                        className="font-medium text-ink-900 hover:text-primary-700"
                      >
                        {item.product_name}
                      </Link>
                      {item.product_unit && (
                        <span className="ml-1 text-xs text-ink-400">/ {item.product_unit}</span>
                      )}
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
            </table>
          </div>

          {reservation.customer_notes && (
            <div className="mt-4 rounded-lg bg-ink-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
                Customer notes
              </p>
              <p className="mt-1 whitespace-pre-line text-sm text-ink-700">
                {reservation.customer_notes}
              </p>
            </div>
          )}
          {reservation.administrator_notes && (
            <div className="mt-3 rounded-lg border border-primary-100 bg-primary-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">
                Admin notes / reasons
              </p>
              <p className="mt-1 whitespace-pre-line text-sm text-ink-800">
                {reservation.administrator_notes}
              </p>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-xl border border-ink-200 bg-white p-5 text-sm">
            <h2 className="font-semibold text-ink-900">Customer</h2>
            <dl className="mt-2 space-y-1.5 text-ink-600">
              <div className="flex justify-between gap-2">
                <dt>Name</dt>
                <dd className="font-medium text-ink-900">
                  {reservation.customer_name || '-'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Email</dt>
                <dd className="max-w-[170px] truncate font-medium text-ink-900">
                  {reservation.customer_email || '-'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Phone</dt>
                <dd className="font-medium text-ink-900">
                  {reservation.customer_phone || '-'}
                </dd>
              </div>
            </dl>
            {reservation.customer_phone && (
              <a
                href={`tel:${reservation.customer_phone}`}
                className="mt-3 flex items-center justify-center gap-1.5 rounded-lg border border-ink-300 px-3 py-2 text-xs font-semibold text-ink-700 hover:bg-ink-50"
              >
                <Phone className="h-3.5 w-3.5" /> Call customer
              </a>
            )}
          </div>

          <div className="rounded-xl border border-ink-200 bg-white p-5 text-sm">
            <h2 className="flex items-center gap-1.5 font-semibold text-ink-900">
              <Clock className="h-4 w-4" /> Timeline
            </h2>
            <dl className="mt-2 space-y-1.5 text-ink-600">
              <div className="flex justify-between gap-2">
                <dt>Placed</dt>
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
              {reservation.expires_at && status === 'confirmed' && (
                <div className="flex justify-between gap-2">
                  <dt>Hold expires</dt>
                  <dd className="font-medium text-amber-700">
                    {formatDateTime(reservation.expires_at)}
                  </dd>
                </div>
              )}
              {reservation.ready_for_pickup_at && (
                <div className="flex justify-between gap-2">
                  <dt>Ready since</dt>
                  <dd className="font-medium text-ink-900">
                    {formatDateTime(reservation.ready_for_pickup_at)}
                  </dd>
                </div>
              )}
              {reservation.completed_at && (
                <div className="flex justify-between gap-2">
                  <dt>Completed</dt>
                  <dd className="font-medium text-ink-900">
                    {formatDateTime(reservation.completed_at)}
                  </dd>
                </div>
              )}
              {reservation.cancelled_at && (
                <div className="flex justify-between gap-2">
                  <dt>Cancelled</dt>
                  <dd className="font-medium text-ink-900">
                    {formatDateTime(reservation.cancelled_at)}
                  </dd>
                </div>
              )}
            </dl>
            {reservation.pickup_instructions && (
              <p className="mt-3 rounded-lg bg-ink-50 p-2.5 text-xs text-ink-700">
                <span className="font-semibold">Pickup instructions:</span>{' '}
                {reservation.pickup_instructions}
              </p>
            )}
          </div>
        </aside>
      </div>

      <Modal
        open={Boolean(prompt)}
        onClose={() => (pending ? undefined : setPrompt(null))}
        title={prompt?.title || ''}
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPrompt(null)}
              disabled={pending}
            >
              Back
            </Button>
            <Button
              type="button"
              variant={prompt?.danger ? 'danger' : 'primary'}
              onClick={runAction}
              loading={pending}
              disabled={prompt?.required && !inputValue.trim()}
            >
              Confirm
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">{prompt?.message}</p>
        {prompt?.fieldLabel && (
          <div className="mt-3">
            <Textarea
              label={prompt.fieldLabel}
              rows={3}
              placeholder={prompt.placeholder || ''}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
            />
          </div>
        )}
      </Modal>
    </div>
  )
}
