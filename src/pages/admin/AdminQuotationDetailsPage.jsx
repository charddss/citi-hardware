import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Save, Send, XCircle } from 'lucide-react'
import { useAdminQuotation, useAdminUpdateQuotation } from '../../hooks/useAdmin.js'
import { useToast } from '../../context/ToastContext.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { StatusBadge } from '../../components/ui/Badge.jsx'
import { ConfirmDialog } from '../../components/ui/Modal.jsx'
import { Textarea } from '../../components/ui/FormFields.jsx'
import { ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { formatDateTime, formatPrice, relativeExpiry } from '../../utils/format.js'
import { errorMessage } from '../../services/errors.js'

const GUIDANCE = {
  pending: 'New request. Set prices and move it to Under review or Quotation ready.',
  under_review: 'You are preparing official pricing. Update line prices, then mark it ready.',
  quotation_ready:
    'Pricing is final - the customer can see it. Call or meet the customer to accept, or reject with a reason.',
  accepted: 'Quotation accepted - arrange fulfillment with the customer.',
  rejected: 'Quotation rejected. The customer sees your reason.',
  cancelled: 'The customer cancelled this request.',
  expired: 'This request expired before review.',
}

const NEXT_STATUSES = [
  { value: 'under_review', label: 'Start review', icon: Send },
  { value: 'quotation_ready', label: 'Mark pricing ready', icon: Check },
  { value: 'accepted', label: 'Accept quotation', icon: Check },
  { value: 'rejected', label: 'Reject', icon: XCircle, danger: true },
]

function QuotationEditor({ quotation }) {
  const toast = useToast()
  const updateQuotation = useAdminUpdateQuotation()

  const [rows, setRows] = useState(() =>
    (quotation.items || []).map((item) => ({
      key: item.id,
      product_id: item.product_id,
      product_name: item.product_name,
      product_unit: item.product_unit || '',
      quantity: Number(item.quantity) || 1,
      quoted_unit_price: Number(item.quoted_unit_price) || 0,
    })),
  )
  const [notes, setNotes] = useState(quotation.administrator_notes || '')
  const [pendingStatus, setPendingStatus] = useState(null)
  const [saveOpen, setSaveOpen] = useState(false)

  const busy = updateQuotation.isPending
  const closed = ['cancelled', 'expired', 'accepted', 'rejected'].includes(quotation.status)
  const proposedTotal = rows.reduce(
    (sum, row) => sum + (Number(row.quantity) || 0) * (Number(row.quoted_unit_price) || 0),
    0,
  )
  const statusDirty =
    rows.some((row, index) => {
      const original = quotation.items?.[index]
      if (!original) return true
      return (
        Number(row.quantity) !== Number(original.quantity) ||
        Number(row.quoted_unit_price) !== Number(original.quoted_unit_price)
      ) || rows.length !== (quotation.items?.length || 0)
    }) || notes !== (quotation.administrator_notes || '')

  function updateRow(key, patch) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }

  function removeRow(key) {
    setRows((current) => current.filter((row) => row.key !== key))
  }

  async function savePricing() {
    try {
      await updateQuotation.mutateAsync({
        id: quotation.id,
        items: rows.map((row) => ({
          product_id: row.product_id,
          quantity: Number(row.quantity),
          quoted_unit_price: Number(row.quoted_unit_price),
        })),
        notes,
      })
      toast.success('Quotation pricing saved.')
      setSaveOpen(false)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  async function applyStatus() {
    try {
      await updateQuotation.mutateAsync({
        id: quotation.id,
        status: pendingStatus.value,
        notes,
      })
      toast.success(`Quotation marked "${pendingStatus.label}".`)
      setPendingStatus(null)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  return (
    <>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-900">Line pricing</h2>
            {!closed && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSaveOpen(true)}
                disabled={busy || rows.length === 0}
              >
                <Save className="h-4 w-4" /> Save pricing
              </Button>
            )}
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink-200 text-left text-xs uppercase tracking-wide text-ink-500">
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 pr-3 text-right">Qty</th>
                  <th className="py-2 pr-3 text-right">Quoted unit price</th>
                  <th className="py-2 text-right">Line total</th>
                  {!closed && <th className="py-2" aria-label="Remove" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {rows.map((row) => (
                  <tr key={row.key}>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-ink-900">{row.product_name}</p>
                      {row.product_unit && (
                        <span className="text-xs text-ink-400">per {row.product_unit}</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right">
                      <input
                        type="number"
                        min="1"
                        value={row.quantity}
                        disabled={closed || busy}
                        onChange={(e) =>
                          updateRow(row.key, {
                            quantity: Math.max(1, Math.trunc(Number(e.target.value) || 1)),
                          })
                        }
                        aria-label={`Quantity for ${row.product_name}`}
                        className="w-20 rounded-md border border-ink-300 px-2 py-1 text-right focus:border-primary-500 focus:outline-none disabled:bg-ink-50"
                      />
                    </td>
                    <td className="py-2.5 pr-3 text-right">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={row.quoted_unit_price}
                        disabled={closed || busy}
                        onChange={(e) =>
                          updateRow(row.key, {
                            quoted_unit_price: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        aria-label={`Quoted price for ${row.product_name}`}
                        className="w-28 rounded-md border border-ink-300 px-2 py-1 text-right focus:border-primary-500 focus:outline-none disabled:bg-ink-50"
                      />
                    </td>
                    <td className="py-2.5 text-right font-semibold text-ink-900">
                      {formatPrice((Number(row.quantity) || 0) * (Number(row.quoted_unit_price) || 0))}
                    </td>
                    {!closed && (
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeRow(row.key)}
                          aria-label={`Remove ${row.product_name}`}
                          className="rounded p-1 text-ink-400 hover:bg-ink-100 hover:text-primary-700"
                        >
                          <XCircle className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-sm text-ink-500">
                      No line items remain.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-ink-200">
                  <td colSpan={3} className="py-2.5 text-right text-sm font-semibold text-ink-700">
                    Proposed total
                  </td>
                  <td className="py-2.5 text-right text-base font-bold text-primary-700">
                    {formatPrice(proposedTotal)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="mt-4">
            <Textarea
              label="Notes to customer / internal"
              rows={3}
              value={notes}
              disabled={closed || busy}
              placeholder="e.g. Price valid for 7 days; includes delivery within Iligan."
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          {statusDirty && !closed && (
            <p className="mt-2 text-xs font-medium text-amber-700">
              Unsaved changes - use Save pricing to apply them.
            </p>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-xl border border-ink-200 bg-white p-5 text-sm">
            <h2 className="font-semibold text-ink-900">Review flow</h2>
            <p className="mt-2 text-ink-600">{GUIDANCE[quotation.status] || ''}</p>

            {!closed && (
              <div className="mt-3 space-y-2">
                {NEXT_STATUSES.filter((option) => option.value !== quotation.status).map(
                  (option) => (
                    <Button
                      key={option.value}
                      type="button"
                      variant={option.danger ? 'danger' : 'outline'}
                      className="w-full"
                      disabled={busy}
                      onClick={() => setPendingStatus(option)}
                    >
                      <option.icon className="h-4 w-4" /> {option.label}
                    </Button>
                  ),
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-ink-200 bg-white p-5 text-sm">
            <h2 className="font-semibold text-ink-900">Customer</h2>
            <dl className="mt-2 space-y-1.5 text-ink-600">
              <div className="flex justify-between gap-2">
                <dt>Name</dt>
                <dd className="font-medium text-ink-900">{quotation.customer_name || '-'}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Email</dt>
                <dd className="max-w-[170px] truncate font-medium text-ink-900">
                  {quotation.customer_email || '-'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Phone</dt>
                <dd className="font-medium text-ink-900">{quotation.customer_phone || '-'}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Status</dt>
                <dd>
                  <StatusBadge status={quotation.status} />
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Created</dt>
                <dd className="font-medium text-ink-900">
                  {formatDateTime(quotation.created_at)}
                </dd>
              </div>
              {quotation.expires_at && (
                <div className="flex justify-between gap-2">
                  <dt>Expires</dt>
                  <dd className="font-medium text-ink-900">
                    {relativeExpiry(quotation.expires_at) || formatDateTime(quotation.expires_at)}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {quotation.customer_notes && (
            <div className="rounded-xl border border-ink-200 bg-white p-5 text-sm">
              <h2 className="font-semibold text-ink-900">Customer notes</h2>
              <p className="mt-2 whitespace-pre-line text-ink-600">{quotation.customer_notes}</p>
            </div>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        onConfirm={savePricing}
        title="Save quotation pricing?"
        message={`Line items and notes will be updated. Proposed total: ${formatPrice(proposedTotal)}.`}
        confirmLabel="Save changes"
        loading={busy}
      />

      <ConfirmDialog
        open={Boolean(pendingStatus)}
        onClose={() => setPendingStatus(null)}
        onConfirm={applyStatus}
        title={pendingStatus ? `Mark as "${pendingStatus.label}"?` : ''}
        message={
          pendingStatus
            ? `Status will change to "${pendingStatus.value}". ${
                pendingStatus.value === 'quotation_ready'
                  ? 'The customer will see the final pricing.'
                  : 'The customer will see this status.'
              }`
            : ''
        }
        confirmLabel="Apply status"
        danger={pendingStatus?.danger}
        loading={busy}
      />
    </>
  )
}

export default function AdminQuotationDetailsPage() {
  const { id } = useParams()
  const { data: quotation, isLoading, isError, error, refetch } = useAdminQuotation(id)

  if (isLoading) return <PageLoading label="Loading quotation..." />
  if (isError || !quotation) {
    return (
      <div className="mx-auto max-w-3xl">
        <ErrorState title="Quotation not found" description={error?.message} onRetry={refetch} />
        <div className="mt-4 text-center">
          <Link to="/admin/quotations" className="text-sm font-medium text-primary-700">
            Back to quotations
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div>
      <Link
        to="/admin/quotations"
        className="inline-flex items-center gap-1 text-sm font-medium text-ink-500 hover:text-primary-700"
      >
        <ArrowLeft className="h-4 w-4" /> Quotations
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-ink-900">{quotation.quotation_number}</h1>
            <StatusBadge status={quotation.status} />
          </div>
          <p className="mt-1 text-sm text-ink-500">
            Created {formatDateTime(quotation.created_at)} - {(quotation.items || []).length} line
            {(quotation.items || []).length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide text-ink-500">Current total</p>
          <p className="text-2xl font-bold text-primary-700">{formatPrice(quotation.total_amount)}</p>
        </div>
      </div>

      <div
        className={`mt-4 rounded-xl border p-4 text-sm ${
          ['cancelled', 'expired', 'rejected'].includes(quotation.status)
            ? 'border-ink-200 bg-ink-50 text-ink-600'
            : quotation.status === 'quotation_ready'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-sky-200 bg-sky-50 text-sky-800'
        }`}
      >
        <p className="font-semibold">{GUIDANCE[quotation.status]}</p>
      </div>

      <QuotationEditor key={quotation.updated_at} quotation={quotation} />
    </div>
  )
}
