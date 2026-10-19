import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, X, ChevronLeft, ChevronRight, PackageSearch } from 'lucide-react'
import { useProducts, useCategories, useBrands } from '../../hooks/useCatalog.js'
import { ProductCard } from '../../components/product/ProductCard.jsx'
import { Button, buttonClasses } from '../../components/ui/Button.jsx'
import { Input, Select } from '../../components/ui/FormFields.jsx'
import { EmptyState, ErrorState, PageLoading } from '../../components/ui/States.jsx'
import {
  PRODUCT_SORT_OPTIONS,
  AVAILABILITY_FILTER_OPTIONS,
  PRODUCT_PAGE_SIZE,
} from '../../utils/constants.js'

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchDraft, setSearchDraft] = useState(searchParams.get('q') || '')
  const [showFilters, setShowFilters] = useState(false)

  const filters = useMemo(
    () => ({
      q: searchParams.get('q') || '',
      category: searchParams.get('category') || '',
      brand: searchParams.get('brand') || '',
      minPrice: searchParams.get('min') || '',
      maxPrice: searchParams.get('max') || '',
      availability: searchParams.get('availability') || '',
      sort: searchParams.get('sort') || 'newest',
      page: Math.max(1, Number(searchParams.get('page')) || 1),
      pageSize: PRODUCT_PAGE_SIZE,
    }),
    [searchParams],
  )

  const { data, isLoading, isError, error, refetch } = useProducts(filters)
  const { data: categories, isLoading: categoriesLoading } = useCategories()
  const { data: brands } = useBrands()

  // Price inputs are uncontrolled: they remount (keyed on the applied URL
  // value) whenever filters change, so they stay in sync without effects.
  const minPriceRef = useRef(null)
  const maxPriceRef = useRef(null)

  const items = data?.items || []
  const total = data?.total || 0
  const totalPages = Math.max(1, Math.ceil(total / PRODUCT_PAGE_SIZE))
  const activeCategory = categories?.find((c) => c.id === filters.category)
  const hasFilters = Boolean(
    filters.q ||
      filters.category ||
      filters.brand ||
      filters.minPrice ||
      filters.maxPrice ||
      filters.availability,
  )

  function updateParams(patch) {
    const next = new URLSearchParams(searchParams)
    Object.entries(patch).forEach(([key, value]) => {
      if (value === '' || value === null || value === undefined) next.delete(key)
      else next.set(key, String(value))
    })
    if (!('page' in patch)) next.delete('page')
    setSearchParams(next, { replace: true })
  }

  function submitSearch(e) {
    e.preventDefault()
    updateParams({ q: searchDraft.trim() })
  }

  function applyPrices(e) {
    e.preventDefault()
    updateParams({
      min: (minPriceRef.current?.value || '').trim(),
      max: (maxPriceRef.current?.value || '').trim(),
    })
  }

  function clearFilters() {
    setSearchDraft('')
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">
            {activeCategory ? activeCategory.name : 'Product Catalog'}
          </h1>
          <p className="mt-1 text-sm text-ink-600">
            {isLoading ? 'Loading products...' : `${total} product${total === 1 ? '' : 's'} found`}
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <form onSubmit={submitSearch} className="relative flex-1 sm:w-72 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search products, brands..."
              aria-label="Search products"
              className="w-full rounded-lg border border-ink-300 bg-white py-2 pl-9 pr-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
            />
          </form>
          <Button
            type="button"
            variant="outline"
            className="lg:hidden"
            onClick={() => setShowFilters((v) => !v)}
          >
            <SlidersHorizontal className="h-4 w-4" /> Filters
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className={`${showFilters ? 'block' : 'hidden'} lg:block`}>
          <div className="space-y-6 rounded-xl border border-ink-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-900">Filters</h2>
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="flex items-center gap-1 text-xs font-medium text-primary-700 hover:text-primary-800"
                >
                  <X className="h-3 w-3" /> Clear
                </button>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
                Category
              </h3>
              <ul className="mt-2 space-y-1">
                <li>
                  <button
                    type="button"
                    onClick={() => updateParams({ category: '' })}
                    className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm ${
                      !filters.category
                        ? 'bg-primary-50 font-semibold text-primary-700'
                        : 'text-ink-700 hover:bg-ink-100'
                    }`}
                  >
                    All categories
                  </button>
                </li>
                {categoriesLoading && <li className="px-2 py-1 text-sm text-ink-500">Loading...</li>}
                {categories?.map((category) => (
                  <li key={category.id}>
                    <button
                      type="button"
                      onClick={() => updateParams({ category: category.id })}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${
                        filters.category === category.id
                          ? 'bg-primary-50 font-semibold text-primary-700'
                          : 'text-ink-700 hover:bg-ink-100'
                      }`}
                    >
                      <span className="truncate">{category.name}</span>
                      <span className="shrink-0 text-xs text-ink-400">
                        {category.product_count ?? 0}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <Select
              label="Brand"
              value={filters.brand}
              onChange={(e) => updateParams({ brand: e.target.value })}
            >
              <option value="">All brands</option>
              {(brands || []).map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </Select>

            <form onSubmit={applyPrices}>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
                Price range
              </p>
              <div className="mt-2 flex items-center gap-2">
                <input
                  ref={minPriceRef}
                  key={`min-${filters.minPrice}`}
                  type="number"
                  min="0"
                  inputMode="numeric"
                  defaultValue={filters.minPrice}
                  placeholder="Min"
                  aria-label="Minimum price"
                  className="w-full rounded-lg border border-ink-300 px-2 py-1.5 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                />
                <span className="text-ink-400">-</span>
                <input
                  ref={maxPriceRef}
                  key={`max-${filters.maxPrice}`}
                  type="number"
                  min="0"
                  inputMode="numeric"
                  defaultValue={filters.maxPrice}
                  placeholder="Max"
                  aria-label="Maximum price"
                  className="w-full rounded-lg border border-ink-300 px-2 py-1.5 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                />
              </div>
              <Button type="submit" variant="outline" size="sm" className="mt-2 w-full">
                Apply price
              </Button>
            </form>

            <Select
              label="Availability"
              value={filters.availability}
              onChange={(e) => updateParams({ availability: e.target.value })}
            >
              {AVAILABILITY_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
        </aside>

        <section>
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-sm text-ink-600">
              {activeCategory ? activeCategory.description : 'Browse the full CitiHardware range.'}
            </p>
            <div className="w-48 shrink-0">
              <Select
                aria-label="Sort products"
                value={filters.sort}
                onChange={(e) => updateParams({ sort: e.target.value })}
              >
                {PRODUCT_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {isLoading && !data ? (
            <PageLoading label="Loading products..." />
          ) : isError ? (
            <ErrorState
              title="Could not load products"
              description={error?.message}
              onRetry={refetch}
            />
          ) : items.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="No products match your filters"
              description="Try a different search term or clear the filters to see the full catalog."
              action={
                hasFilters ? (
                  <Button type="button" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : null
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <nav
                  className="mt-8 flex items-center justify-center gap-3"
                  aria-label="Product pagination"
                >
                  <button
                    type="button"
                    className={buttonClasses({ variant: 'outline', size: 'sm' })}
                    disabled={filters.page <= 1}
                    onClick={() => updateParams({ page: filters.page - 1 })}
                  >
                    <ChevronLeft className="h-4 w-4" /> Previous
                  </button>
                  <span className="text-sm text-ink-600">
                    Page {filters.page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    className={buttonClasses({ variant: 'outline', size: 'sm' })}
                    disabled={filters.page >= totalPages}
                    onClick={() => updateParams({ page: filters.page + 1 })}
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
