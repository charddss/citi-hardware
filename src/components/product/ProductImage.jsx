import { Hammer } from 'lucide-react'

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

export function ProductImage({ product, className = '', rounded = 'rounded-lg' }) {
  if (product?.image_url) {
    return (
      <img
        src={product.image_url}
        alt={product.name}
        loading="lazy"
        className={`h-full w-full object-cover ${className}`}
        onError={(e) => {
          e.currentTarget.style.display = 'none'
        }}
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
