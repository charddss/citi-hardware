import { useState } from 'react'
import { Hammer } from 'lucide-react'
import { PRODUCT_IMAGES } from '../../data/product-images.js'

const CATEGORY_ICONS = {
  'Cement & Construction': '🧱',
  'Paints & Painting Supplies': '🎨',
  'Lumber & Wood Products': '🪵',
  'Steel Bars & Metal Materials': '⚙️',
  'Electrical Supplies': '⚡',
  'Plumbing Supplies': '🚰',
  'Hand Tools': '🔨',
  'Power Tools': '🛠️',
  'Safety Equipment': '🦺',
  'Building Accessories': '🔩',
}

// The manifest stores root-absolute paths (/images/products/...); prefix the
// Vite base so images resolve both at "/" and at "/citihardware/".
function resolveImage(product) {
  if (product?.image_url) return product.image_url
  const mapped = PRODUCT_IMAGES[product?.name]
  if (!mapped) return ''
  const base = import.meta.env.BASE_URL || '/'
  return `${base}${mapped.replace(/^\//, '')}`
}

export function ProductImage({ product, className = '', rounded = 'rounded-lg' }) {
  const src = resolveImage(product)
  // Remember which src failed (rather than a boolean) so switching to another
  // product's image automatically retries without needing an effect.
  const [failedSrc, setFailedSrc] = useState('')

  if (src && failedSrc !== src) {
    return (
      <img
        src={src}
        alt={product?.name || 'Product'}
        loading="lazy"
        className={`h-full w-full object-cover ${className}`}
        onError={() => setFailedSrc(src)}
      />
    )
  }
  const icon = CATEGORY_ICONS[product?.category_name] || null
  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-ink-100 to-ink-200 ${rounded} ${className}`}
    >
      {icon ? (
        <span className="text-4xl" aria-hidden="true">
          {icon}
        </span>
      ) : (
        <Hammer className="h-8 w-8 text-ink-400" aria-hidden="true" />
      )}
      <span className="px-2 text-center text-[10px] font-medium uppercase tracking-wide text-ink-400">
        {product?.category_name || 'CitiHardware'}
      </span>
    </div>
  )
}
