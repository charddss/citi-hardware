import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ClipboardList, Clock, XCircle } from 'lucide-react'
import { useQuotation, useCancelQuotation } from '../../hooks/useCustomerOrders.js'
import { useToast } from '../../context/ToastContext.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { StatusBadge } from '../../components/ui/Badge.jsx'
import { ConfirmDialog } from '../../components/ui/Modal.jsx'
import { ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { formatDateTime, formatPrice, relativeExpiry } from '../../utils/format.js'
import { errorMessage } from '../../services/errors.js'

const STEPS = [
  { key: 'pending', label: 'Submitted' },
  { key: 'under_review', label: 'Under review' },
  { key: 'quotation_ready', label: 'Quotation ready' },
  { key: 'accepted', label: 'Accepted' },
]

const GUIDANCE = {
  pending: 'Your request is queued. A staff member will review it shortly.',
  under_review: 'Our team is preparing official pricing for your items.',
  quotation_ready:
    'Your quotation is ready with final pricing. Visit the store or call us to confirm and accept it.',
  accepted: 'This quotation has been accepted. Proceed to the store to arrange pickup or delivery.',
  rejected: 'This quotation was declined. Contact us if you need an alternative offer.',
  cancelled: 'You cancelled this quotation. You can submit a new request anytime.',
  expired: 'This quotation expired before it was accepted. Submit a new request for current prices.',
}

function currentStepIndex(status) {
  if (status === 'accepted') return STEPS.length - 1
  const index = STEPS.findIndex((step) => step.key === status)
  if (index >= 0) return index
  if (status === 'rejected' || status === 'cancelled' || status === 'expired') return 0
  return 0
}

export default function QuotationDetailsPage() {
  const { id } = useParams()
  const toast = useToast()
  const { data: quotation, isLoading, isError, error, refetch } = useQuotation(id)
  const cancelQuotation = useCancelQuotation()
  const [confirmOpen, setConfirmOpen] = useState(false)

  if (isLoading) return <PageLoading label="Loading quotation..." />
  if (isError || !quotation) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState
          title="Quotation not found"
          description={error?.message || 'This quotation may have been removed.'}
          onRetry={refetch}
        />
        <div className="mt-4 text-center">
          <Link to="/my-quotations" className="text-sm font-medium text-primary-700">
            Back to my quotations
          </Link>
        </div>
      </div>
    )
  }

  const canCancel = ['pending', 'under_review'].includes(quotation.status)
  const items = quotation.items || []
  const stepIndex = currentStepIndex(quotation.status)
  const closed = ['rejected', 'cancelled', 'expired'].includes(quotation.status)

  async function handleCancel() {
    try {
      await cancelQuotation.mutateAsync(quotation.id)
      toast.info('Quotation cancelled.')
      setConfirmOpen(false)
      refetch()
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link
        to="/my-quotations"
        className="inline-flex items-center gap-1 text-sm font-medium text-ink-500 hover:text-primary-700"
      >
        <ArrowLeft className="h-4 w-4" /> My quotations
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-ink-900 sm:text-2xl">
              {quotation.quotation_number}
            </h1>
            <StatusBadge status={quotation.status} />
          </div>
          <p className="mt-1 text-sm text-ink-500">
            Submitted {formatDateTime(quotation.created_at)}
            {quotation.expires_at && ` - ${relativeExpiry(quotation.expires_at)}`}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide text-ink-500">Total</p>
          <p className="text-2xl font-bold text-primary-700">
            {formatPrice(quotation.total_amount)}
          </p>
        </div>
      </div>

      <div
        className={`mt-4 rounded-xl border p-4 text-sm ${
          closed
            ? 'border-ink-200 bg-ink-50 text-ink-600'
            : quotation.status === 'quotation_ready'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-sky-200 bg-sky-50 text-sky-800'
        }`}
      >
        <p className="font-semibold">{GUIDANCE[quotation.status] || 'Quotation update.'}</p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-ink-900">Items</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink-200 text-left text-xs uppercase tracking-wide text-ink-500">
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 pr-3 text-right">Qty</th>
                  <th className="py-2 pr-3 text-right">Quoted price</th>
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
                      {formatPrice(item.quoted_unit_price)}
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
                    Estimated total
                  </td>
                  <td className="py-2.5 text-right text-base font-bold text-primary-700">
                    {formatPrice(quotation.total_amount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {quotation.customer_notes && (
            <div className="mt-4 rounded-lg bg-ink-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Your notes</p>
              <p className="mt-1 whitespace-pre-line text-sm text-ink-700">
                {quotation.customer_notes}
              </p>
            </div>
          )}

          {quotation.administrator_notes && (
            <div className="mt-3 rounded-lg border border-primary-100 bg-primary-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">
                Notes from CitiHardware
              </p>
              <p className="mt-1 whitespace-pre-line text-sm text-ink-800">
                {quotation.administrator_notes}
              </p>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-xl border border-ink-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-ink-900">Progress</h2>
            <ol className="mt-3 space-y-3">
              {STEPS.map((step, index) => {
                const done = index <= stepIndex && !closed
                const active = index === stepIndex && !closed
                return (
                  <li key={step.key} className="flex items-center gap-2.5 text-sm">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                        done
                          ? 'bg-primary-600 text-white'
                          : 'border border-ink-300 bg-white text-ink-400'
                      } ${active ? 'ring-2 ring-primary-200' : ''}`}
                    >
                      {done ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span
                      className={
                        active ? 'font-semibold text-ink-900' : 'text-ink-600'
                      }
                    >
                      {step.label}
                    </span>
                  </li>
                )
              })}
            </ol>
            {closed && (
              <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-primary-700">
                <XCircle className="h-4 w-4" /> Closed - {quotation.status}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-ink-200 bg-white p-5 text-sm text-ink-600">
            <p className="flex items-center gap-1.5 font-semibold text-ink-900">
              <ClipboardList className="h-4 w-4" /> Summary
            </p>
            <dl className="mt-2 space-y-1.5">
              <div className="flex justify-between gap-2">
                <dt>Status</dt>
                <dd>
                  <StatusBadge status={quotation.status} />
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Items</dt>
                <dd className="font-medium text-ink-900">{items.length}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Created</dt>
                <dd className="font-medium text-ink-900">{formatDateTime(quotation.created_at)}</dd>
              </div>
              {quotation.expires_at && (
                <div className="flex justify-between gap-2">
                  <dt>Expires</dt>
                  <dd className="font-medium text-ink-900">
                    {formatDateTime(quotation.expires_at)}
                  </dd>
                </div>
              )}
            </dl>

            {canCancel && (
              <Button
                type="button"
                variant="danger"
                className="mt-4 w-full"
                onClick={() => setConfirmOpen(true)}
              >
                Cancel quotation
              </Button>
            )}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleCancel}
        title="Cancel this quotation?"
        message="Your request will be closed and staff will stop preparing pricing for it."
        confirmLabel="Yes, cancel quotation"
        danger
        loading={cancelQuotation.isPending}
      />
    </div>
  )
}
