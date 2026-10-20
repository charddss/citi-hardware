import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, CalendarCheck, Send } from 'lucide-react'
import { useCart } from '../../context/CartContext.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useToast } from '../../context/ToastContext.jsx'
import { useAvailability } from '../../hooks/useCatalog.js'
import { useSubmitReservation } from '../../hooks/useCustomerOrders.js'
import { Button } from '../../components/ui/Button.jsx'
import { Textarea } from '../../components/ui/FormFields.jsx'
import { EmptyState } from '../../components/ui/States.jsx'
import { ProductImage } from '../../components/product/ProductImage.jsx'
import { reservationRequestSchema, zodFieldErrors } from '../../utils/validators.js'
import { formatPrice } from '../../utils/format.js'
import { errorMessage } from '../../services/errors.js'

export default function ReserveOrderPage() {
  const { items, subtotal, setQuantity, removeItem, clear } = useCart()
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const submitReservation = useSubmitReservation()

  const productIds = useMemo(() => items.map((i) => i.product.id), [items])
  const { data: availability, isLoading: availabilityLoading } = useAvailability(productIds)

  const [notes, setNotes] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [serverError, setServerError] = useState('')

  const availabilityById = useMemo(() => {
    const map = new Map()
    ;(availability || []).forEach((row) => map.set(row.product_id, row))
    return map
  }, [availability])

  const problems = items
    .map(({ product, quantity }) => {
      const avail = availabilityById.get(product.id)
      if (!avail) return null
      if (avail.stock_status === 'out_of_stock' || avail.available_stock <= 0) {
        return { productId: product.id, name: product.name, kind: 'out', available: 0 }
      }
      if (quantity > avail.available_stock) {
        return {
          productId: product.id,
          name: product.name,
          kind: 'over',
          available: avail.available_stock,
        }
      }
      return null
    })
    .filter(Boolean)

  const blocked = availabilityLoading || problems.length > 0 || items.length === 0

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={CalendarCheck}
          title="No products to reserve"
          description="Add products from the catalog, then reserve them for pickup at the Tibanga store."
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
    if (!user) {
      navigate('/login', { state: { from: '/reserve/checkout' } })
      return
    }
    const parsed = reservationRequestSchema.safeParse({ notes })
    if (!parsed.success) {
      setFieldErrors(zodFieldErrors(parsed.error))
      return
    }
    setFieldErrors({})
    try {
      const result = await submitReservation.mutateAsync({
        items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
        notes: parsed.data.notes || '',
      })
      clear()
      toast.success(`Reservation ${result?.reservation_number || ''} submitted for confirmation.`)
      navigate(result?.id ? `/reservations/${result.id}` : '/my-reservations', { replace: true })
    } catch (error) {
      setServerError(errorMessage(error))
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-ink-900">Reserve for Pickup</h1>
      <p className="mt-1 text-sm text-ink-600">
        We hold your items in-store. Stock is reserved only after the store confirms your
        request - no payment is made online.
      </p>

      {problems.length > 0 && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <p className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-4 w-4" /> Some items need attention before you can
            reserve:
          </p>
          <ul className="mt-2 space-y-1.5">
            {problems.map((problem) => (
              <li key={problem.productId} className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{problem.name}</span>
                <span>
                  -{' '}
                  {problem.kind === 'out'
                    ? 'out of stock'
                    : `only ${problem.available} left (you requested more)`}
                </span>
                <button
                  type="button"
                  className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900 hover:bg-amber-200"
                  onClick={() =>
                    problem.kind === 'out' ? removeItem(problem.productId) : setQuantity(problem.productId, problem.available)
                  }
                >
                  {problem.kind === 'out' ? 'Remove' : `Set to ${problem.available}`}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-ink-900">Reserved items</h2>
          <ul className="mt-3 divide-y divide-ink-100">
            {items.map(({ product, quantity }) => {
              const avail = availabilityById.get(product.id)
              return (
                <li key={product.id} className="flex items-center gap-3 py-3">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-ink-100">
                    <ProductImage product={product} rounded="rounded-lg" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink-900">{product.name}</p>
                    <p className="text-xs text-ink-500">
                      {quantity} x {formatPrice(product.price)} / {product.unit}
                      {avail && !availabilityLoading && (
                        <span className="ml-1">
                          - {avail.available_stock} available
                        </span>
                      )}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-ink-900">
                    {formatPrice(product.price * quantity)}
                  </p>
                  <button
                    type="button"
                    aria-label={`Remove ${product.name}`}
                    onClick={() => removeItem(product.id)}
                    className="shrink-0 rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-primary-700"
                  >
                    &times;
                  </button>
                </li>
              )
            })}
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
              label="Notes for the store (optional)"
              rows={3}
              placeholder="e.g. Will pick up on Saturday morning; please prepare under the name Juan."
              error={fieldErrors.notes}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <div className="flex flex-wrap gap-3">
              <Button type="submit" loading={submitReservation.isPending} disabled={blocked}>
                <Send className="h-4 w-4" /> Submit reservation
              </Button>
              <Link to="/cart">
                <Button type="button" variant="outline">
                  Back to cart
                </Button>
              </Link>
            </div>
            {availabilityLoading && (
              <p className="text-xs text-ink-500">Checking current availability...</p>
            )}
          </form>
        </section>

        <aside className="h-fit rounded-xl border border-ink-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-ink-900">Estimated total</h2>
          <p className="mt-2 text-2xl font-bold text-primary-700">{formatPrice(subtotal)}</p>
          <ol className="mt-4 space-y-2 text-xs text-ink-600">
            <li>1. Submit your reservation request.</li>
            <li>2. The store confirms and holds your stock (you get a hold window).</li>
            <li>3. Pick up at the Tibanga store - pay in-store.</li>
          </ol>
          <p className="mt-3 rounded-lg bg-ink-50 p-2.5 text-xs text-ink-600">
            Unconfirmed holds expire automatically so other customers can buy the stock.
          </p>
        </aside>
      </div>
    </div>
  )
}
