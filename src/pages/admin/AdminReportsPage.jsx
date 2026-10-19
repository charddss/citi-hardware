import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Boxes, CalendarCheck, ClipboardList, PackageOpen, Tags } from 'lucide-react'
import {
  useDashboardStats,
  useAdminReservations,
  useAdminQuotations,
  useAdminInventory,
} from '../../hooks/useAdmin.js'
import { StatCard } from '../../components/ui/Card.jsx'
import { ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { formatPrice } from '../../utils/format.js'

const STATUS_ROWS = [
  { key: 'pending', label: 'Pending' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'ready_for_pickup', label: 'Ready for pickup' },
  { key: 'completed', label: 'Completed' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'expired', label: 'Expired' },
]

const PIPELINE_COLORS = {
  pending: '#f59e0b',
  confirmed: '#0ea5e9',
  ready_for_pickup: '#111827',
  completed: '#10b981',
  rejected: '#dc2626',
  cancelled: '#9ca3af',
  expired: '#7c3aed',
}

function sumBy(items, key) {
  return (items || []).reduce((total, row) => total + (Number(row[key]) || 0), 0)
}

export default function AdminReportsPage() {
  const { data: stats, isLoading, isError, error, refetch } = useDashboardStats()
  const { data: completed } = useAdminReservations({ status: 'completed', pageSize: 100 })
  const { data: accepted } = useAdminQuotations({ status: 'accepted', pageSize: 100 })
  const { data: inventory } = useAdminInventory({ pageSize: 100 })

  if (isLoading) return <PageLoading label="Loading reports..." />
  if (isError || !stats) {
    return (
      <ErrorState
        title="Could not load reports"
        description={error?.message}
        onRetry={refetch}
      />
    )
  }

  const totalStock = stats.total_physical_stock ?? 0
  const inStockProducts = Math.max(
    0,
    stats.active_products - stats.low_stock_products - stats.out_of_stock_products,
  )
  const stockHealth = [
    { label: 'In stock', value: inStockProducts, color: 'bg-emerald-500' },
    { label: 'Low stock', value: stats.low_stock_products, color: 'bg-amber-500' },
    { label: 'Out of stock', value: stats.out_of_stock_products, color: 'bg-primary-600' },
  ]
  const healthMax = Math.max(1, ...stockHealth.map((row) => row.value))

  const pipelineData = STATUS_ROWS.map((row) => ({
    ...row,
    count: stats.reservations_by_status?.[row.key] || 0,
  })).filter((row) => row.count > 0)

  const topProducts = [...(inventory?.items || [])]
    .sort((a, b) => b.physical_stock - a.physical_stock)
    .slice(0, 8)
    .map((product) => ({
      name: product.name.length > 16 ? `${product.name.slice(0, 15)}…` : product.name,
      stock: product.physical_stock,
    }))

  const completedValue = sumBy(completed?.items, 'subtotal')
  const acceptedValue = sumBy(accepted?.items, 'total_amount')

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Active products"
          value={stats.active_products ?? 0}
          icon={Tags}
          hint={`${stats.total_categories ?? 0} categories`}
        />
        <StatCard
          label="Units in stock"
          value={totalStock}
          icon={Boxes}
          hint="Physical units on hand"
        />
        <StatCard
          label="Low stock"
          value={stats.low_stock_products ?? 0}
          icon={PackageOpen}
          tone="warning"
          hint="At or below threshold"
        />
        <StatCard
          label="Out of stock"
          value={stats.out_of_stock_products ?? 0}
          icon={PackageOpen}
          tone="danger"
          hint="Unavailable for reservation"
        />
        <StatCard
          label="Completed orders"
          value={stats.completed_reservations ?? 0}
          icon={CalendarCheck}
          tone="success"
          hint={`${completed?.total ?? 0} collected`}
        />
        <StatCard
          label="Awaiting quotation review"
          value={stats.pending_quotations ?? 0}
          icon={ClipboardList}
          tone="info"
          hint="Pending requests"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-ink-900">Reservation pipeline</h2>
          <p className="mt-1 text-xs text-ink-500">All-time counts by status.</p>
          {pipelineData.length === 0 ? (
            <p className="mt-6 text-sm text-ink-500">No reservations recorded yet.</p>
          ) : (
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={pipelineData}
                  layout="vertical"
                  margin={{ left: 8, right: 16, top: 8, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={110}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip />
                  <Bar dataKey="count" name="Reservations" radius={[0, 4, 4, 0]}>
                    {pipelineData.map((row) => (
                      <Cell key={row.key} fill={PIPELINE_COLORS[row.key] || '#64748b'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink-900">Top products by stock</h2>
              <p className="mt-1 text-xs text-ink-500">Highest physical stock, top 8.</p>
            </div>
            <Link
              to="/admin/inventory"
              className="text-xs font-medium text-primary-700 hover:text-primary-800"
            >
              Inventory
            </Link>
          </div>
          {topProducts.length === 0 ? (
            <p className="mt-6 text-sm text-ink-500">No inventory records yet.</p>
          ) : (
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProducts} margin={{ left: -18, right: 8, top: 8 }}>
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10 }}
                    interval={0}
                    angle={-30}
                    textAnchor="end"
                    height={70}
                  />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="stock" name="Units" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-ink-900">Stock health</h2>
          <p className="mt-1 text-xs text-ink-500">Active products by availability status.</p>
          <ul className="mt-4 space-y-4">
            {stockHealth.map((row) => (
              <li key={row.label}>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-700">{row.label}</span>
                  <span className="font-bold text-ink-900">{row.value}</span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink-100">
                  <div
                    className={`h-full rounded-full ${row.color}`}
                    style={{ width: `${Math.round((row.value / healthMax) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-ink-500">
            {stats.active_products} active products total.
          </p>
        </section>

        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-ink-900">Value signals</h2>
          <p className="mt-1 text-xs text-ink-500">
            Snapshot sums from completed orders and accepted quotations.
          </p>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-4 py-3">
              <dt className="font-medium text-emerald-800">
                Completed reservations ({completed?.total ?? 0})
              </dt>
              <dd className="text-lg font-bold text-emerald-700">
                {formatPrice(completedValue)}
              </dd>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-sky-50 px-4 py-3">
              <dt className="font-medium text-sky-800">
                Accepted quotations ({accepted?.total ?? 0})
              </dt>
              <dd className="text-lg font-bold text-sky-700">{formatPrice(acceptedValue)}</dd>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-ink-50 px-4 py-3">
              <dt className="font-medium text-ink-700">Combined</dt>
              <dd className="text-lg font-bold text-ink-900">
                {formatPrice(completedValue + acceptedValue)}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-ink-400">
            Totals sum up to 100 rows per status; sufficient for store-scale volumes.
          </p>
        </section>
      </div>
    </div>
  )
}
