import { Link, useNavigate } from 'react-router-dom'
import {
  Search,
  ArrowRight,
  ShieldCheck,
  CalendarCheck,
  Store,
  Phone,
  Clock,
  PackageCheck,
} from 'lucide-react'
import { useState } from 'react'
import { useCategories, useProducts, useSettings } from '../../hooks/useCatalog.js'
import { ProductCard } from '../../components/product/ProductCard.jsx'
import { Card } from '../../components/ui/Card.jsx'
import { Spinner } from '../../components/ui/Spinner.jsx'
import { parsePromotions } from '../../utils/format.js'
import { CATEGORY_EMOJI } from '../../utils/constants.js'

export default function HomePage() {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const { data: categories, isLoading: categoriesLoading } = useCategories()
  const { data: featured, isLoading: featuredLoading } = useProducts({ featured: true, pageSize: 4 })
  const { data: newest, isLoading: newestLoading } = useProducts({ sort: 'newest', pageSize: 8 })
  const { data: inStock, isLoading: inStockLoading } = useProducts({
    availability: 'in_stock',
    pageSize: 4,
    sort: 'name',
  })
  const { data: settings } = useSettings()
  const promotions = parsePromotions(settings?.promotions)

  function submitSearch(e) {
    e.preventDefault()
    navigate(`/products?q=${encodeURIComponent(query.trim())}`)
  }

  return (
    <div>
      {/* Hero */}
      <section className="bg-gradient-to-br from-primary-700 via-primary-600 to-primary-800 text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide">
            <Store className="h-3.5 w-3.5" /> Iligan - Tibanga
          </p>
          <h1 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
            Check hardware stock and reserve before you visit the store
          </h1>
          <p className="mt-3 max-w-xl text-sm text-primary-100 sm:text-base">
            Browse cement, paints, lumber, steel, electrical, plumbing, tools, and more. Get a
            quotation request or reserve available products online for pickup.
          </p>
          <form onSubmit={submitSearch} className="mt-6 flex max-w-xl gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search cement, paint, steel bars..."
                aria-label="Search products"
                className="w-full rounded-lg border-0 bg-white py-3 pl-9 pr-3 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-2 focus:outline-white"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-ink-900 px-5 py-3 text-sm font-semibold text-white hover:bg-ink-800"
            >
              Search
            </button>
          </form>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/products"
              className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-primary-700 hover:bg-primary-50"
            >
              Browse catalog <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/store-location"
              className="inline-flex items-center gap-2 rounded-lg border border-white/40 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
            >
              Store location
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6">
        {/* Promotions */}
        {promotions.length > 0 && (
          <section>
            <div className="mb-4 flex items-end justify-between">
              <div>
                <h2 className="text-xl font-bold text-ink-900">Promotions</h2>
                <p className="text-sm text-ink-500">Administrator-managed store promotions</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {promotions.map((promo, index) => (
                <div
                  key={`${promo.title}-${index}`}
                  className="rounded-xl border border-primary-200 bg-primary-50 p-5"
                >
                  <span className="inline-block rounded bg-primary-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    {promo.badge || 'Promo'}
                  </span>
                  <h3 className="mt-3 font-bold text-ink-900">{promo.title}</h3>
                  <p className="mt-1 text-sm text-ink-600">{promo.subtitle}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Categories */}
        <section>
          <div className="mb-4 flex items-end justify-between">
            <div>
              <h2 className="text-xl font-bold text-ink-900">Shop by category</h2>
              <p className="text-sm text-ink-500">Find what you need, faster</p>
            </div>
            <Link to="/products" className="text-sm font-semibold text-primary-700 hover:underline">
              View all products
            </Link>
          </div>
          {categoriesLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="h-24 animate-pulse rounded-xl bg-ink-100" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {categories?.map((category) => (
                <Link
                  key={category.id}
                  to={`/products?category=${category.id}`}
                  className="group rounded-xl border border-ink-200 bg-white p-4 text-center shadow-sm transition-colors hover:border-primary-300 hover:bg-primary-50"
                >
                  <span className="text-2xl" aria-hidden="true">
                    {CATEGORY_EMOJI[category.name] || '📦'}
                  </span>
                  <p className="mt-2 text-sm font-semibold text-ink-800 group-hover:text-primary-700">
                    {category.name}
                  </p>
                  <p className="text-xs text-ink-500">{category.product_count} products</p>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Featured */}
        <section>
          <div className="mb-4 flex items-end justify-between">
            <div>
              <h2 className="text-xl font-bold text-ink-900">Featured products</h2>
              <p className="text-sm text-ink-500">Popular picks from the catalog</p>
            </div>
          </div>
          {featuredLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-80 animate-pulse rounded-xl bg-ink-100" />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {featured?.items?.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>

        {/* Reserve CTA */}
        <section className="overflow-hidden rounded-2xl bg-ink-900 text-white">
          <div className="grid gap-8 p-8 lg:grid-cols-2 lg:p-10">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-primary-600 px-3 py-1 text-xs font-bold uppercase tracking-wide">
                <CalendarCheck className="h-3.5 w-3.5" /> Reserved Order
              </p>
              <h2 className="mt-4 text-2xl font-bold">Reserve products online, pick up at the store</h2>
              <p className="mt-2 text-sm text-ink-300">
                Submit a reservation request, get admin confirmation, and collect your items at
                CitiHardware Iligan - Tibanga. No online payment required.
              </p>
              <Link
                to="/products"
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold hover:bg-primary-700"
              >
                Start reserving <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <ol className="space-y-3">
              {[
                ['Browse & select products', 'Check live availability indicators.'],
                ['Submit reservation', 'Quantities are validated against available stock.'],
                ['Admin confirms', 'Stock is allocated so nobody else can take it.'],
                ['Pick up at the store', 'Show your reservation number and collect.'],
              ].map(([title, text], index) => (
                <li key={title} className="flex gap-3 rounded-lg bg-white/5 p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-600 text-sm font-bold">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold">{title}</p>
                    <p className="text-xs text-ink-300">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* New arrivals */}
        <section>
          <div className="mb-4 flex items-end justify-between">
            <div>
              <h2 className="text-xl font-bold text-ink-900">New in the catalog</h2>
              <p className="text-sm text-ink-500">Latest sample products</p>
            </div>
            <Link to="/products?sort=newest" className="text-sm font-semibold text-primary-700 hover:underline">
              See more
            </Link>
          </div>
          {newestLoading ? (
            <Spinner className="h-8 w-8 text-primary-600" />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {newest?.items?.slice(0, 4).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>

        {/* Stock highlights */}
        <section>
          <div className="mb-4 flex items-end justify-between">
            <div>
              <h2 className="text-xl font-bold text-ink-900">Ready for pickup</h2>
              <p className="text-sm text-ink-500">Products currently in stock</p>
            </div>
            <Link to="/products?availability=in_stock" className="text-sm font-semibold text-primary-700 hover:underline">
              See all in-stock
            </Link>
          </div>
          {inStockLoading ? (
            <Spinner className="h-8 w-8 text-primary-600" />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {inStock?.items?.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>

        {/* Store info */}
        <section className="grid gap-4 sm:grid-cols-3">
          <Card>
            <div className="flex items-start gap-3">
              <Store className="mt-0.5 h-5 w-5 text-primary-600" />
              <div>
                <h3 className="font-semibold text-ink-900">{settings?.store_name || 'CitiHardware'}</h3>
                <p className="mt-1 text-sm text-ink-600">{settings?.store_address || 'Store address placeholder'}</p>
              </div>
            </div>
          </Card>
          <Card>
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 text-primary-600" />
              <div>
                <h3 className="font-semibold text-ink-900">Store hours</h3>
                <p className="mt-1 text-sm text-ink-600">{settings?.store_hours || 'Hours placeholder'}</p>
              </div>
            </div>
          </Card>
          <Card>
            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-5 w-5 text-primary-600" />
              <div>
                <h3 className="font-semibold text-ink-900">Contact</h3>
                <p className="mt-1 text-sm text-ink-600">{settings?.store_phone || 'Phone placeholder'}</p>
              </div>
            </div>
          </Card>
        </section>

        {/* Trust strip */}
        <section className="grid gap-4 rounded-xl border border-ink-200 bg-ink-50 p-6 sm:grid-cols-3">
          {[
            [PackageCheck, 'Accurate availability', 'Stock status updates with every reservation and pickup.'],
            [CalendarCheck, 'Online reservation', 'Reserve items before visiting to secure your pickup.'],
            [ShieldCheck, 'Protected accounts', 'Your quotations and reservations are private to you.'],
          ].map(([Icon, title, text]) => (
            <div key={title} className="flex gap-3">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary-600" />
              <div>
                <p className="text-sm font-semibold text-ink-900">{title}</p>
                <p className="text-xs text-ink-600">{text}</p>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
