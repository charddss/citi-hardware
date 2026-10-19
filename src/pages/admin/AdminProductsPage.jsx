import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Archive, ArchiveRestore, ArrowRight, Package, Plus, Search } from 'lucide-react'
import { useAdminProducts, useSetProductActive } from '../../hooks/useAdmin.js'
import { useCategories } from '../../hooks/useCatalog.js'
import { useToast } from '../../context/ToastContext.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Badge, StatusBadge } from '../../components/ui/Badge.jsx'
import { ConfirmDialog } from '../../components/ui/Modal.jsx'
import { EmptyState, ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { Pagination } from '../../components/admin/Pagination.jsx'
import { formatPrice } from '../../utils/format.js'
import { errorMessage } from '../../services/errors.js'

export default function AdminProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const toast = useToast()
  const status = searchParams.get('active') || ''
  const category = searchParams.get('category') || ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const [searchDraft, setSearchDraft] = useState(searchParams.get('q') || '')
  const [toggleTarget, setToggleTarget] = useState(null)

  const filters = { q: searchParams.get('q') || '', category, active: status, page, pageSize: 20 }
  const { data, isLoading, isError, error, refetch } = useAdminProducts(filters)
  const { data: categories } = useCategories()
  const setProductActive = useSetProductActive()

  function updateParams(patch) {
    const next = new URLSearchParams(searchParams)
    Object.entries(patch).forEach(([key, value]) => {
      if (value === '' || value == null) next.delete(key)
      else next.set(key, String(value))
    })
    if (!('page' in patch)) next.delete('page')
    setSearchParams(next, { replace: true })
  }

  async function toggleActive() {
    if (!toggleTarget) return
    try {
      await setProductActive.mutateAsync({
        id: toggleTarget.id,
        active: !toggleTarget.is_active,
      })
      toast.success(
        toggleTarget.is_active
          ? `"${toggleTarget.name}" archived (hidden from storefront).`
          : `"${toggleTarget.name}" restored to the storefront.`,
      )
      setToggleTarget(null)
      refetch()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const items = data?.items || []

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-ink-600">
          {isLoading ? 'Loading...' : `${data?.total ?? 0} product${(data?.total ?? 0) === 1 ? '' : 's'}`}
        </p>
        <div className="flex flex-wrap gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              updateParams({ q: searchDraft.trim() })
            }}
            className="flex gap-2"
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                type="search"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                placeholder="Search name or brand..."
                aria-label="Search products"
                className="w-56 rounded-lg border border-ink-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
              />
            </div>
            <Button type="submit" variant="outline">
              Search
            </Button>
          </form>
          <select
            value={category}
            onChange={(e) => updateParams({ category: e.target.value })}
            aria-label="Filter by category"
            className="rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm text-ink-700 focus:border-primary-500 focus:outline-none"
          >
            <option value="">All categories</option>
            {(categories || []).map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => updateParams({ active: e.target.value })}
            aria-label="Filter by availability"
            className="rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm text-ink-700 focus:border-primary-500 focus:outline-none"
          >
            <option value="">All products</option>
            <option value="active">Active only</option>
            <option value="archived">Archived only</option>
          </select>
          <Link to="/admin/products/new">
            <Button type="button">
              <Plus className="h-4 w-4" /> Add product
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-4">
        {isLoading ? (
          <PageLoading label="Loading products..." />
        ) : isError ? (
          <ErrorState
            title="Could not load products"
            description={error?.message}
            onRetry={refetch}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products found"
            description="Add your first product or adjust the search filters."
            action={
              <Link to="/admin/products/new">
                <Button type="button">
                  <Plus className="h-4 w-4" /> Add product
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-ink-200 bg-white">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="border-b border-ink-200 bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-right">Stock (phys / alloc / avail)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((product) => (
                  <tr key={product.id} className="hover:bg-ink-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink-900">{product.name}</p>
                      <p className="text-xs text-ink-500">
                        {product.brand || 'No brand'} / {product.unit}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-ink-600">{product.category_name || '-'}</td>
                    <td className="px-4 py-3 text-right font-semibold text-ink-900">
                      {formatPrice(product.price)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="font-medium text-ink-800">{product.physical_stock}</span>
                      <span className="text-ink-400"> / </span>
                      <span className="text-ink-600">{product.allocated_stock}</span>
                      <span className="text-ink-400"> / </span>
                      <span className="font-semibold text-primary-700">
                        {product.available_stock}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge status={product.stock_status} />
                        {!product.is_active && <Badge tone="neutral">Archived</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Link to={`/admin/products/${product.id}/edit`}>
                          <Button type="button" variant="outline" size="sm">
                            Edit
                          </Button>
                        </Link>
                        <Button
                          type="button"
                          variant={product.is_active ? 'ghost' : 'success'}
                          size="sm"
                          onClick={() => setToggleTarget(product)}
                        >
                          {product.is_active ? (
                            <>
                              <Archive className="h-4 w-4" /> Archive
                            </>
                          ) : (
                            <>
                              <ArchiveRestore className="h-4 w-4" /> Restore
                            </>
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 pb-4">
              <Pagination
                page={data?.page || page}
                total={data?.total || 0}
                pageSize={data?.pageSize || 20}
                onPage={(next) => updateParams({ page: next })}
              />
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={toggleActive}
        title={toggleTarget?.is_active ? 'Archive this product?' : 'Restore this product?'}
        message={
          toggleTarget?.is_active
            ? 'It will be hidden from the storefront. Existing reservations are unaffected.'
            : 'It will become visible and reservable on the storefront again.'
        }
        confirmLabel={toggleTarget?.is_active ? 'Archive' : 'Restore'}
        danger={Boolean(toggleTarget?.is_active)}
        loading={setProductActive.isPending}
      />
    </div>
  )
}
