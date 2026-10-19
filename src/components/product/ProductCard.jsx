import { Link, useNavigate } from 'react-router-dom'
import { ShoppingCart, Eye, CalendarCheck } from 'lucide-react'
import { Button, buttonClasses } from '../ui/Button.jsx'
import { Badge, StatusBadge } from '../ui/Badge.jsx'
import { ProductImage } from './ProductImage.jsx'
import { useCart } from '../../context/CartContext.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useToast } from '../../context/ToastContext.jsx'
import { formatPrice } from '../../utils/format.js'

export function ProductCard({ product }) {
  const { addItem } = useCart()
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const reservable = product.stock_status !== 'out_of_stock'

  function handleAddToQuotation() {
    addItem(product, 1)
    toast.success(`${product.name} added to your quotation cart.`)
  }

  function handleReserve() {
    if (!user) {
      toast.info('Please sign in to reserve products.')
      navigate('/login', { state: { from: '/products' } })
      return
    }
    if (!reservable) {
      toast.error('This product is out of stock and cannot be reserved.')
      return
    }
    addItem(product, 1)
    navigate('/reserve/checkout')
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-ink-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      <Link to={`/products/${product.id}`} className="relative block h-44 overflow-hidden bg-ink-100">
        <ProductImage product={product} rounded="" />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          <StatusBadge status={product.stock_status} />
          {product.is_sample && <Badge tone="info">Sample</Badge>}
          {product.is_featured && <Badge tone="danger">Featured</Badge>}
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-500">
          {product.category_name}
        </p>
        <Link to={`/products/${product.id}`}>
          <h3 className="mt-1 line-clamp-2 text-sm font-semibold text-ink-900 group-hover:text-primary-700">
            {product.name}
          </h3>
        </Link>
        {product.brand && <p className="mt-0.5 text-xs text-ink-500">Brand: {product.brand}</p>}
        <div className="mt-2 flex items-baseline justify-between">
          <p className="text-lg font-bold text-primary-700">{formatPrice(product.price)}</p>
          <span className="text-xs text-ink-500">/ {product.unit}</span>
        </div>
        <div className="mt-auto flex flex-col gap-2 pt-3">
          <div className="flex gap-2">
            <Link
              to={`/products/${product.id}`}
              className={`${buttonClasses({ variant: 'outline', size: 'sm', className: 'flex-1' })}`}
            >
              <Eye className="h-4 w-4" /> Details
            </Link>
            <Button size="sm" variant="outline" className="flex-1" onClick={handleAddToQuotation}>
              <ShoppingCart className="h-4 w-4" /> Quote
            </Button>
          </div>
          <Button
            size="sm"
            className="w-full"
            onClick={handleReserve}
            disabled={!reservable}
            title={reservable ? 'Reserve this product' : 'Out of stock'}
          >
            <CalendarCheck className="h-4 w-4" /> Reserve Product
          </Button>
        </div>
      </div>
    </article>
  )
}
