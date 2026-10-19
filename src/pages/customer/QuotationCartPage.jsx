import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarCheck, ClipboardList, ShoppingCart, Trash2 } from 'lucide-react'
import { useCart } from '../../context/CartContext.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { Button, buttonClasses } from '../../components/ui/Button.jsx'
import { EmptyState } from '../../components/ui/States.jsx'
import { ProductImage } from '../../components/product/ProductImage.jsx'
import { formatPrice } from '../../utils/format.js'

export default function QuotationCartPage() {
  const { items, count, subtotal, setQuantity, removeItem, clear } = useCart()
  const { user } = useAuth()
  const navigate = useNavigate()

  function goRequest() {
    if (!user) {
      navigate('/login', { state: { from: '/cart' } })
      return
    }
    navigate('/quotation/request')
  }

  function goReserve() {
    if (!user) {
      navigate('/login', { state: { from: '/reserve/checkout' } })
      return
    }
    navigate('/reserve/checkout')
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={ShoppingCart}
          title="Your quotation cart is empty"
          description="Browse the catalog and add products to request a price quotation or reserve them for pickup."
          action={
            <Link to="/products">
              <Button type="button">
                Browse products <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          }
        />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Quotation Cart</h1>
          <p className="mt-1 text-sm text-ink-600">
            {count} item{count === 1 ? '' : 's'} ready to request a quotation or reserve for
            pickup.
          </p>
        </div>
        <button
          type="button"
          onClick={clear}
          className="flex items-center gap-1 text-sm font-medium text-ink-500 hover:text-primary-700"
        >
          <Trash2 className="h-4 w-4" /> Clear cart
        </button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <ul className="space-y-3">
          {items.map(({ product, quantity }) => (
            <li
              key={product.id}
              className="flex gap-4 rounded-xl border border-ink-200 bg-white p-4"
            >
              <Link
                to={`/products/${product.id}`}
                className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-ink-100"
              >
                <ProductImage product={product} rounded="rounded-lg" />
              </Link>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      to={`/products/${product.id}`}
                      className="truncate text-sm font-semibold text-ink-900 hover:text-primary-700"
                    >
                      {product.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {formatPrice(product.price)} / {product.unit}
                      {product.category_name ? ` - ${product.category_name}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(product.id)}
                    aria-label={`Remove ${product.name}`}
                    className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-primary-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="flex items-center rounded-lg border border-ink-300">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      className="h-8 w-8 text-ink-600 hover:bg-ink-100 disabled:text-ink-300"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity(product.id, quantity - 1)}
                    >
                      -
                    </button>
                    <span className="w-8 text-center text-sm font-semibold">{quantity}</span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      className="h-8 w-8 text-ink-600 hover:bg-ink-100"
                      onClick={() => setQuantity(product.id, quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                  <p className="text-sm font-bold text-ink-900">
                    {formatPrice(product.price * quantity)}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit rounded-xl border border-ink-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-ink-900">Summary</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between text-ink-600">
              <dt>Items</dt>
              <dd className="font-medium text-ink-900">{count}</dd>
            </div>
            <div className="flex justify-between text-ink-600">
              <dt>Estimated subtotal</dt>
              <dd className="font-bold text-primary-700">{formatPrice(subtotal)}</dd>
            </div>
          </dl>
          <p className="mt-3 rounded-lg bg-ink-50 p-2.5 text-xs text-ink-600">
            Prices are indicative. Final prices are confirmed in your official quotation, and
            stock is only reserved after staff confirmation.
          </p>

          <div className="mt-4 space-y-2">
            <Button type="button" className="w-full" onClick={goRequest}>
              <ClipboardList className="h-4 w-4" /> Request Quotation
            </Button>
            <Button type="button" variant="outline" className="w-full" onClick={goReserve}>
              <CalendarCheck className="h-4 w-4" /> Reserve for Pickup
            </Button>
            <Link to="/products" className={buttonClasses({ variant: 'ghost', className: 'w-full' })}>
              Continue shopping
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}
