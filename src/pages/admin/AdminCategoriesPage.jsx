import { Link } from 'react-router-dom'
import { ArrowRight, FolderTree, PackageSearch } from 'lucide-react'
import { useCategories } from '../../hooks/useCatalog.js'
import { useProducts } from '../../hooks/useCatalog.js'
import { Button } from '../../components/ui/Button.jsx'
import { EmptyState, ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { formatDateTime } from '../../utils/format.js'
import { CATEGORY_EMOJI } from '../../utils/constants.js'

export default function AdminCategoriesPage() {
  const { data: categories, isLoading, isError, error, refetch } = useCategories()
  const { data: lowStock } = useProducts({ availability: 'low_stock', pageSize: 100 })
  const { data: outOfStock } = useProducts({ availability: 'out_of_stock', pageSize: 100 })

  if (isLoading) return <PageLoading label="Loading categories..." />
  if (isError) {
    return (
      <ErrorState
        title="Could not load categories"
        description={error?.message}
        onRetry={refetch}
      />
    )
  }

  const items = categories || []
  const lowSet = new Set((lowStock?.items || []).map((p) => p.category_id))
  const outSet = new Set((outOfStock?.items || []).map((p) => p.category_id))

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-ink-600">
          {items.length} categor{items.length === 1 ? 'y' : 'ies'} - counts show active products
        </p>
        <div className="flex gap-2">
          <Link to="/admin/inventory?availability=low_stock">
            <Button type="button" variant="outline" size="sm">
              <PackageSearch className="h-4 w-4" /> Low stock items ({lowStock?.total ?? 0})
            </Button>
          </Link>
          <Link to="/admin/inventory?availability=out_of_stock">
            <Button type="button" variant="outline" size="sm">
              Out of stock ({outOfStock?.total ?? 0})
            </Button>
          </Link>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={FolderTree}
            title="No categories yet"
            description="Categories are created during setup and are shown here with their product counts."
          />
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((category) => (
            <div
              key={category.id}
              className="rounded-xl border border-ink-200 bg-white p-5 transition-shadow hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink-100 text-lg">
                    {CATEGORY_EMOJI[category.name] || '📦'}
                  </span>
                  <div>
                    <h2 className="font-semibold text-ink-900">{category.name}</h2>
                    <p className="text-xs text-ink-500">
                      Added {formatDateTime(category.created_at)}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-bold text-primary-700">
                  {category.product_count} item{category.product_count === 1 ? '' : 's'}
                </span>
              </div>

              <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm text-ink-600">
                {category.description || 'No description.'}
              </p>

              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {lowSet.has(category.id) && (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-700 ring-1 ring-amber-600/20 ring-inset">
                    Low stock items
                  </span>
                )}
                {outSet.has(category.id) && (
                  <span className="rounded-full bg-primary-50 px-2 py-0.5 font-semibold text-primary-700 ring-1 ring-primary-600/20 ring-inset">
                    Out of stock items
                  </span>
                )}
              </div>

              <div className="mt-4">
                <Link to={`/admin/products?category=${category.id}`}>
                  <Button type="button" variant="outline" size="sm" className="w-full">
                    View products <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="mt-6 rounded-lg border border-ink-200 bg-ink-50 px-4 py-3 text-xs text-ink-500">
        Category records are managed in the database seed. Contact the administrator to add or
        rename categories, then re-run <code className="font-mono">npm run seed:sql</code> updates
        as needed.
      </p>
    </div>
  )
}
