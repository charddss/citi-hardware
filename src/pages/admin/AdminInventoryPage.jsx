import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDownToLine, ArrowUpFromLine, Boxes, History, Scale, Search } from 'lucide-react'
import { useAdminInventory, useStockMove } from '../../hooks/useAdmin.js'
import { useToast } from '../../context/ToastContext.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { StatusBadge } from '../../components/ui/Badge.jsx'
import { Modal } from '../../components/ui/Modal.jsx'
import { Input, Textarea } from '../../components/ui/FormFields.jsx'
import { EmptyState, ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { Pagination } from '../../components/admin/Pagination.jsx'
import { errorMessage } from '../../services/errors.js'

const AVAILABILITY_OPTIONS = [
  { value: '', label: 'All stock levels' },
  { value: 'in_stock', label: 'In stock' },
  { value: 'low_stock', label: 'Low stock' },
  { value: 'out_of_stock', label: 'Out of stock' },
]

const MOVEMENTS = {
  stock_in: {
    label: 'Stock in (receive)',
    icon: ArrowDownToLine,
    variant: 'success',
    positive: true,
    hint: 'Add new physical units received from a supplier.',
  },
  stock_out: {
    label: 'Stock out (deduct)',
    icon: ArrowUpFromLine,
    variant: 'outline',
    positive: true,
    hint: 'Remove units (damage, transfer, sale). Cannot deduct allocated stock.',
  },
  adjustment: {
    label: 'Adjustment (correction)',
    icon: Scale,
    variant: 'outline',
    positive: false,
    hint: 'Correct the counted quantity. Use a negative number to reduce.',
  },
}

export default function AdminInventoryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const availability = searchParams.get('availability') || ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const [searchDraft, setSearchDraft] = useState(searchParams.get('q') || '')
  const [move, setMove] = useState(null)
  const [quantity, setQuantity] = useState('')
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState('')
  const toast = useToast()
  const stockMove = useStockMove()

  const filters = { q: searchParams.get('q') || '', availability, page, pageSize: 20 }
  const { data, isLoading, isError, error, refetch } = useAdminInventory(filters)

  function updateParams(patch) {
    const next = new URLSearchParams(searchParams)
    Object.entries(patch).forEach(([key, value]) => {
      if (value === '' || value == null) next.delete(key)
      else next.set(key, String(value))
    })
    if (!('page' in patch)) next.delete('page')
    setSearchParams(next, { replace: true })
  }

  function openMove(product, type) {
    setMove({ product, type })
    setQuantity('')
    setNotes('')
    setFormError('')
  }

  async function submitMove() {
    const config = MOVEMENTS[move.type]
    const qty = Number(quantity)
    if (!Number.isInteger(qty)) {
      setFormError('Enter a whole number of units.')
      return
    }
    if (config.positive && qty <= 0) {
      setFormError('Quantity must be greater than zero.')
      return
    }
    if (!config.positive && qty === 0) {
      setFormError('Adjustment cannot be zero.')
      return
    }
    try {
      const result = await stockMove.mutateAsync({
        product_id: move.product.id,
        type: move.type,
        quantity: qty,
        notes: notes.trim(),
      })
      toast.success(
        `${config.label.split(' (')[0]} saved. Physical stock is now ${result?.physical_stock ?? '?'} units.`,
      )
      setMove(null)
    } catch (err) {
      setFormError(errorMessage(err))
    }
  }

  const items = data?.items || []

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-ink-600">
          {isLoading
            ? 'Loading...'
            : `${data?.total ?? 0} product${(data?.total ?? 0) === 1 ? '' : 's'}`}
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
                placeholder="Search product..."
                aria-label="Search inventory"
                className="w-56 rounded-lg border border-ink-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
              />
            </div>
            <Button type="submit" variant="outline">
              Search
            </Button>
          </form>
          <select
            value={availability}
            onChange={(e) => updateParams({ availability: e.target.value })}
            aria-label="Filter by stock level"
            className="rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm text-ink-700 focus:border-primary-500 focus:outline-none"
          >
            {AVAILABILITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <Link to="/admin/inventory/movements">
            <Button type="button" variant="outline">
              <History className="h-4 w-4" /> Movement history
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-4">
        {isLoading ? (
          <PageLoading label="Loading inventory..." />
        ) : isError ? (
          <ErrorState
            title="Could not load inventory"
            description={error?.message}
            onRetry={refetch}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Boxes}
            title="No inventory records match"
            description="Adjust the search or stock-level filter to see products."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-ink-200 bg-white">
            <table className="w-full min-w-[880px] text-sm">
              <thead>
                <tr className="border-b border-ink-200 bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3 text-right">Physical</th>
                  <th className="px-4 py-3 text-right">Allocated</th>
                  <th className="px-4 py-3 text-right">Available</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Stock actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((product) => (
                  <tr key={product.id} className="hover:bg-ink-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink-900">{product.name}</p>
                      <p className="text-xs text-ink-500">
                        {product.brand || 'No brand'}
                        {product.category_name ? ` - ${product.category_name}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-ink-800">
                      {product.physical_stock}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-ink-600">
                      {product.allocated_stock}
                    </td>
                    <td className="px-4 py-3 text-right text-base font-bold text-primary-700">
                      {product.available_stock}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={product.stock_status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="success"
                          size="sm"
                          onClick={() => openMove(product, 'stock_in')}
                        >
                          <ArrowDownToLine className="h-4 w-4" /> In
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openMove(product, 'stock_out')}
                        >
                          <ArrowUpFromLine className="h-4 w-4" /> Out
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => openMove(product, 'adjustment')}
                        >
                          <Scale className="h-4 w-4" /> Adjust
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

      <Modal
        open={Boolean(move)}
        onClose={stockMove.isPending ? undefined : () => setMove(null)}
        title={move ? `${MOVEMENTS[move.type].label} - ${move.product.name}` : ''}
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="rounded-lg border border-ink-300 bg-white px-4 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50 disabled:opacity-50"
              onClick={() => setMove(null)}
              disabled={stockMove.isPending}
            >
              Cancel
            </button>
            <Button type="button" onClick={submitMove} loading={stockMove.isPending}>
              Save movement
            </Button>
          </>
        }
      >
        {move && (
          <div className="space-y-3 text-sm">
            <p className="text-ink-600">{MOVEMENTS[move.type].hint}</p>

            <div className="grid grid-cols-3 gap-2 rounded-lg bg-ink-50 p-3 text-center">
              <div>
                <p className="text-xs text-ink-500">Physical</p>
                <p className="font-semibold text-ink-900">{move.product.physical_stock}</p>
              </div>
              <div>
                <p className="text-xs text-ink-500">Allocated</p>
                <p className="font-semibold text-ink-900">{move.product.allocated_stock}</p>
              </div>
              <div>
                <p className="text-xs text-ink-500">Available</p>
                <p className="font-semibold text-primary-700">{move.product.available_stock}</p>
              </div>
            </div>

            <Input
              label={MOVEMENTS[move.type].positive ? 'Quantity (units)' : 'Delta (can be negative)'}
              type="number"
              step="1"
              placeholder={MOVEMENTS[move.type].positive ? 'e.g. 10' : 'e.g. -3'}
              value={quantity}
              onChange={(e) => {
                setQuantity(e.target.value)
                setFormError('')
              }}
              error={formError || undefined}
              autoFocus
            />
            <Textarea
              label="Reason / notes"
              rows={2}
              placeholder="e.g. Delivery PO-1042 / damaged units / shelf count correction"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        )}
      </Modal>
    </div>
  )
}
