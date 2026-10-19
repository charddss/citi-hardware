import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ClipboardList, Send } from 'lucide-react'
import { useCart } from '../../context/CartContext.jsx'
import { useToast } from '../../context/ToastContext.jsx'
import { useSubmitQuotation } from '../../hooks/useCustomerOrders.js'
import { Button } from '../../components/ui/Button.jsx'
import { Textarea } from '../../components/ui/FormFields.jsx'
import { EmptyState } from '../../components/ui/States.jsx'
import { quotationRequestSchema, zodFieldErrors } from '../../utils/validators.js'
import { formatPrice } from '../../utils/format.js'
import { errorMessage } from '../../services/errors.js'

export default function RequestQuotationPage() {
  const { items, subtotal, clear } = useCart()
  const navigate = useNavigate()
  const toast = useToast()
  const submitQuotation = useSubmitQuotation()

  const [notes, setNotes] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [serverError, setServerError] = useState('')

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={ClipboardList}
          title="Nothing to request yet"
          description="Add products to your quotation cart first, then come back to send your request."
          action={
            <Link to="/products">
              <Button type="button">Browse products</Button>
            </Link>
          }
        />
      </div>
    )
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setServerError('')
    const parsed = quotationRequestSchema.safeParse({ notes })
    if (!parsed.success) {
      setFieldErrors(zodFieldErrors(parsed.error))
      return
    }
    setFieldErrors({})
    try {
      const result = await submitQuotation.mutateAsync({
        items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
        notes: parsed.data.notes || '',
      })
      clear()
      toast.success(`Quotation ${result?.quotation_number || ''} submitted.`)
      navigate(result?.id ? `/quotation/${result.id}` : '/my-quotations', { replace: true })
    } catch (error) {
      setServerError(errorMessage(error))
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-ink-900">Request a Quotation</h1>
      <p className="mt-1 text-sm text-ink-600">
        Review your items and add any notes. Our staff will respond with official pricing - no
        payment is made online.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-ink-900">
            Items ({items.reduce((sum, i) => sum + i.quantity, 0)})
          </h2>
          <ul className="mt-3 divide-y divide-ink-100">
            {items.map(({ product, quantity }) => (
              <li key={product.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink-900">{product.name}</p>
                  <p className="text-xs text-ink-500">
                    {quantity} x {formatPrice(product.price)} / {product.unit}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-semibold text-ink-900">
                  {formatPrice(product.price * quantity)}
                </p>
              </li>
            ))}
          </ul>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            {serverError && (
              <div
                role="alert"
                className="rounded-lg bg-primary-50 px-3 py-2 text-sm font-medium text-primary-700"
              >
                {serverError}
              </div>
            )}
            <Textarea
              label="Notes for our staff (optional)"
              rows={4}
              placeholder="e.g. Deliver to Tibanga site next week; needed for a kitchen renovation quote."
              error={fieldErrors.notes}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <div className="flex flex-wrap gap-3">
              <Button type="submit" loading={submitQuotation.isPending}>
                <Send className="h-4 w-4" /> Submit request
              </Button>
              <Link to="/cart">
                <Button type="button" variant="outline">
                  Back to cart
                </Button>
              </Link>
            </div>
          </form>
        </section>

        <aside className="h-fit rounded-xl border border-ink-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-ink-900">Estimated subtotal</h2>
          <p className="mt-2 text-2xl font-bold text-primary-700">{formatPrice(subtotal)}</p>
          <p className="mt-3 text-xs text-ink-500">
            Submitted quotations appear under <strong>My Quotations</strong>. You can track the
            review status there and cancel while the request is still under review.
          </p>
          <Link
            to="/my-quotations"
            className="mt-3 inline-block text-sm font-medium text-primary-700 hover:text-primary-800"
          >
            View my quotations
          </Link>
        </aside>
      </div>
    </div>
  )
}
