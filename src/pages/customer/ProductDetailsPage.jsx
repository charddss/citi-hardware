import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarCheck, Minus, PackageSearch, Plus, ShoppingCart, Store } from 'lucide-react'
import { useProduct, useProducts } from '../../hooks/useCatalog.js'
import { useSubmitReservation } from '../../hooks/useCustomerOrders.js'
import { useCart } from '../../context/CartContext.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useToast } from '../../context/ToastContext.jsx'
import { ProductImage } from '../../components/product/ProductImage.jsx'
import { ProductCard } from '../../components/product/ProductCard.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Badge, StatusBadge } from '../../components/ui/Badge.jsx'
import { EmptyState, ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { formatPrice } from '../../utils/format.js'

export default function ProductDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const { user } = useAuth()
  const { addItem } = useCart()

  const {
    data: product,
    isLoading,
    isError,
    error,
    refetch,
  } = useProduct(id)
  const submitReservation = useSubmitReservation()
  const [qty, setQty] = useState(1)

  const available = Math.max(0, Number(product?.available_stock) || 0)
  const outOfStock = product?.stock_status === 'out_of_stock'
  const maxQty = Math.max(1, available)

  const { data: related } = useProducts(
    { category: product?.category_id || '', pageSize: 5 },
    { enabled: Boolean(product?.category_id) },
  )
  const relatedItems = (related?.items || []).filter((p) => p.id !== id).slice(0, 4)

  function changeQty(delta) {
    setQty((current) => Math.min(Math.max(1, current + delta), maxQty))
  }

  function handleAddToQuote() {
    if (!product || outOfStock) return
    addItem(product, qty)
    toast.success(`${qty} x ${product.name} added to your quotation cart.`)
  }

  async function handleReserve() {
    if (!product) return
    if (!user) {
      toast.info('Please sign in to reserve products.')
      navigate('/login', { state: { from: location.pathname } })
      return
    }
    if (outOfStock) {
      toast.error('This product is out of stock and cannot be reserved.')
      return
    }
    if (qty > available) {
      toast.error(`Only ${available} unit(s) are available for reservation.`)
      setQty(available)
      return
    }
    try {
      const result = await submitReservation.mutateAsync({
        items: [{ product_id: product.id, quantity: qty }],
        notes: '',
      })
      toast.success(`Reservation ${result?.reservation_number || ''} submitted for confirmation.`)
      if (result?.id) navigate(`/reservations/${result.id}`)
      else navigate('/my-reservations')
    } catch (err) {
      toast.error(err?.message || 'Could not submit your reservation.')
    }
  }

  if (isLoading) {
    return <PageLoading label="Loading product..." />
  }

  if (isError || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState
          title="Product not found"
          description={error?.message || 'This product may no longer be available.'}
          onRetry={refetch}
        />
        <div className="mt-4 text-center">
          <Link to="/products" className="text-sm font-medium text-primary-700 hover:text-primary-800">
            Back to all products
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <nav className="flex items-center gap-2 text-sm text-ink-500" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-primary-700">
          Home
        </Link>
        <span>/</span>
        <Link to="/products" className="hover:text-primary-700">
          Products
        </Link>
        <span>/</span>
        <span className="truncate text-ink-700">{product.category_name}</span>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div className="relative aspect-square overflow-hidden rounded-xl border border-ink-200 bg-ink-100">
          <ProductImage product={product} rounded="" />
          <div className="absolute left-3 top-3 flex flex-wrap gap-1">
            <StatusBadge status={product.stock_status} />
            {product.is_sample && <Badge tone="info">Sample</Badge>}
            {product.is_featured && <Badge tone="danger">Featured</Badge>}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
            {product.category_name}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-ink-900 sm:text-3xl">{product.name}</h1>
          {product.brand && <p className="mt-1 text-sm text-ink-600">Brand: {product.brand}</p>}

          <div className="mt-4 flex items-baseline gap-2">
            <p className="text-3xl font-bold text-primary-700">{formatPrice(product.price)}</p>
            <span className="text-sm text-ink-500">/ {product.unit}</span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <StatusBadge status={product.stock_status} />
            {!outOfStock && (
              <span className="text-sm text-ink-600">
                {available} unit{available === 1 ? '' : 's'} available
              </span>
            )}
            <Link
              to="/store-location"
              className="flex items-center gap-1 text-xs font-medium text-ink-500 hover:text-primary-700"
            >
              <Store className="h-3.5 w-3.5" /> Pick up at Tibanga store
            </Link>
          </div>

          <div className="mt-6">
            <p className="text-sm font-medium text-ink-700">Quantity</p>
            <div className="mt-2 flex w-40 items-center rounded-lg border border-ink-300 bg-white">
              <button
                type="button"
                onClick={() => changeQty(-1)}
                disabled={qty <= 1 || outOfStock}
                aria-label="Decrease quantity"
                className="flex h-10 w-10 items-center justify-center rounded-l-lg text-ink-600 hover:bg-ink-100 disabled:cursor-not-allowed disabled:text-ink-300"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                type="number"
                min={1}
                max={maxQty}
                value={qty}
                disabled={outOfStock}
                onChange={(e) => {
                  const value = Number(e.target.value)
                  setQty(Number.isFinite(value) ? Math.min(Math.max(1, Math.trunc(value)), maxQty) : 1)
                }}
                aria-label="Reservation quantity"
                className="h-10 w-full border-x border-ink-300 text-center text-sm font-semibold focus:outline-none"
              />
              <button
                type="button"
                onClick={() => changeQty(1)}
                disabled={qty >= maxQty || outOfStock}
                aria-label="Increase quantity"
                className="flex h-10 w-10 items-center justify-center rounded-r-lg text-ink-600 hover:bg-ink-100 disabled:cursor-not-allowed disabled:text-ink-300"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            {outOfStock && (
              <p className="mt-2 text-sm font-medium text-primary-700">
                Out of stock - reservations are currently unavailable.
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={handleAddToQuote}
              disabled={outOfStock}
            >
              <ShoppingCart className="h-4 w-4" /> Add to Quotation
            </Button>
            <Button
              type="button"
              className="flex-1"
              onClick={handleReserve}
              disabled={outOfStock}
              loading={submitReservation.isPending}
            >
              <CalendarCheck className="h-4 w-4" />
              {submitReservation.isPending ? 'Reserving...' : 'Reserve Product'}
            </Button>
          </div>

          <div className="mt-6 rounded-xl border border-ink-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-ink-900">Product details</h2>
            <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
              <div className="flex justify-between gap-3 sm:block">
                <dt className="text-ink-500">Brand</dt>
                <dd className="font-medium text-ink-900 sm:mt-0.5">{product.brand || '-'}</dd>
              </div>
              <div className="flex justify-between gap-3 sm:block">
                <dt className="text-ink-500">Category</dt>
                <dd className="font-medium text-ink-900 sm:mt-0.5">{product.category_name}</dd>
              </div>
              <div className="flex justify-between gap-3 sm:block">
                <dt className="text-ink-500">Unit</dt>
                <dd className="font-medium text-ink-900 sm:mt-0.5">{product.unit}</dd>
              </div>
              <div className="flex justify-between gap-3 sm:block">
                <dt className="text-ink-500">Availability</dt>
                <dd className="mt-0.5 sm:mt-0.5">
                  <StatusBadge status={product.stock_status} />
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      <section className="mt-10 rounded-xl border border-ink-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-ink-900">Description</h2>
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-700">
          {product.description || 'No description available for this product.'}
        </p>
      </section>

      {relatedItems.length > 0 && (
        <section className="mt-10">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-ink-900">Related products</h2>
            <Link
              to={`/products?category=${encodeURIComponent(product.category_id)}`}
              className="flex items-center gap-1 text-sm font-medium text-primary-700 hover:text-primary-800"
            >
              View all <ArrowLeft className="h-4 w-4 rotate-180" />
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            {relatedItems.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {relatedItems.length === 0 && (
        <div className="mt-10">
          <EmptyState
            icon={PackageSearch}
            title="No related products"
            description="Browse the full catalog for more items in this category."
          />
        </div>
      )}
    </div>
  )
}
