// Shared UI constants for the storefront.

export const CATEGORY_EMOJI = {
  'Cement & Construction': '\u{1F9F1}', // brick
  'Paints & Painting Supplies': '\u{1F3A8}', // artist palette
  'Lumber & Wood Products': '\u{1FAB5}', // wood
  'Steel Bars & Metal Materials': '\u{1F529}', // nut and bolt
  'Electrical Supplies': '\u{26A1}', // high voltage
  'Plumbing Supplies': '\u{1F6BF}', // shower
  'Hand Tools': '\u{1F527}', // wrench
  'Power Tools': '\u{1FA9A}', // carpentry saw
  'Safety Equipment': '\u{1F9BA}', // safety vest
  'Building Accessories': '\u{1F528}', // hammer
}

export const PRODUCT_SORT_OPTIONS = [
  { value: 'newest', label: 'Newest arrivals' },
  { value: 'name', label: 'Name (A-Z)' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
]

export const AVAILABILITY_FILTER_OPTIONS = [
  { value: '', label: 'All availability' },
  { value: 'in_stock', label: 'In stock' },
  { value: 'low_stock', label: 'Low stock' },
  { value: 'out_of_stock', label: 'Out of stock' },
]

export const PRODUCT_PAGE_SIZE = 12
