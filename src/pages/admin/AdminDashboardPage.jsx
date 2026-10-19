import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  ClipboardList,
  PackageCheck,
  PackageOpen,
  Boxes,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'
import { useDashboardStats, useAuditLogs } from '../../hooks/useAdmin.js'
import { StatCard } from '../../components/ui/Card.jsx'
import { ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { formatDateTime } from '../../utils/format.js'

const STATUS_COLORS = {
  pending: '#f59e0b',
  confirmed: '#0ea5e9',
  ready_for_pickup: '#111827',
  completed: '#10b981',
  rejected: '#dc2626',
  cancelled: '#9ca3af',
  expired: '#7c3aed',
}

const STATUS_LABELS = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  ready_for_pickup: 'Ready',
  completed: 'Completed',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  expired: 'Expired',
}

export default function AdminDashboardPage() {
  const { data: stats, isLoading, isError, error, refetch } = useDashboardStats()
  const { data: audit } = useAuditLogs({ pageSize: 6 })

  if (isLoading) return <PageLoading label="Loading dashboard..." />
  if (isError || !stats) {
    return (
      <ErrorState
        title="Could not load dashboard"
        description={error?.message}
        onRetry={refetch}
      />
    )
  }

  const reservationData = Object.entries(stats.reservations_by_status || {})
    .filter(([, value]) => value > 0)
    .map(([status, value]) => ({
      status,
      label: STATUS_LABELS[status] || status,
      value,
      fill: STATUS_COLORS[status] || '#64748b',
    }))

  const categoryData = (stats.stock_by_category || []).filter((row) => row.stock > 0)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Pending reservations"
          value={stats.pending_reservations ?? 0}
          icon={CalendarCheck}
          hint="Awaiting confirmation"
          tone="warning"
        />
        <StatCard
          label="Ready for pickup"
          value={stats.ready_for_pickup ?? 0}
          icon={PackageCheck}
          hint="Prepared orders"
          tone="success"
        />
        <StatCard
          label="Pending quotations"
          value={stats.pending_quotations ?? 0}
          icon={ClipboardList}
          hint="Awaiting review"
          tone="info"
        />
        <StatCard
          label="Low stock items"
          value={stats.low_stock_products ?? 0}
          icon={AlertTriangle}
          hint="At or below threshold"
          tone="warning"
        />
        <StatCard
          label="Out of stock"
          value={stats.out_of_stock_products ?? 0}
          icon={PackageOpen}
          hint="Unavailable products"
          tone="danger"
        />
        <StatCard
          label="Units in stock"
          value={stats.total_physical_stock ?? 0}
          icon={Boxes}
          hint={`${stats.active_products ?? 0} active products`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-900">Reservations by status</h2>
            <Link
              to="/admin/reservations"
              className="flex items-center gap-1 text-xs font-medium text-primary-700 hover:text-primary-800"
            >
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {reservationData.length === 0 ? (
            <p className="mt-6 text-sm text-ink-500">No reservations yet.</p>
          ) : (
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={reservationData}
                    dataKey="value"
                    nameKey="label"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                  >
                    {reservationData.map((entry) => (
                      <Cell key={entry.status} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-900">Physical stock by category</h2>
            <Link
              to="/admin/inventory"
              className="flex items-center gap-1 text-xs font-medium text-primary-700 hover:text-primary-800"
            >
              Inventory <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {categoryData.length === 0 ? (
            <p className="mt-6 text-sm text-ink-500">No stock recorded yet.</p>
          ) : (
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} margin={{ left: -20, right: 8, top: 8 }}>
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10 }}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={60}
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
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-900">Needs attention</h2>
          </div>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link
                to="/admin/reservations?status=pending"
                className="flex items-center justify-between rounded-lg border border-ink-200 px-3 py-2.5 hover:border-primary-300 hover:bg-primary-50"
              >
                <span className="text-ink-700">
                  Reservations waiting for confirmation
                </span>
                <span className="flex items-center gap-2 font-bold text-primary-700">
                  {stats.pending_reservations ?? 0} <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </li>
            <li>
              <Link
                to="/admin/quotations?status=pending"
                className="flex items-center justify-between rounded-lg border border-ink-200 px-3 py-2.5 hover:border-primary-300 hover:bg-primary-50"
              >
                <span className="text-ink-700">Quotations waiting for review</span>
                <span className="flex items-center gap-2 font-bold text-primary-700">
                  {stats.pending_quotations ?? 0} <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </li>
            <li>
              <Link
                to="/admin/reservations?status=ready_for_pickup"
                className="flex items-center justify-between rounded-lg border border-ink-200 px-3 py-2.5 hover:border-primary-300 hover:bg-primary-50"
              >
                <span className="text-ink-700">Orders ready for customer pickup</span>
                <span className="flex items-center gap-2 font-bold text-primary-700">
                  {stats.ready_for_pickup ?? 0} <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </li>
            <li>
              <Link
                to="/admin/inventory?availability=low_stock"
                className="flex items-center justify-between rounded-lg border border-ink-200 px-3 py-2.5 hover:border-primary-300 hover:bg-primary-50"
              >
                <span className="text-ink-700">Products at low stock threshold</span>
                <span className="flex items-center gap-2 font-bold text-amber-600">
                  {stats.low_stock_products ?? 0} <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-900">Recent activity</h2>
            <Link
              to="/admin/audit-logs"
              className="flex items-center gap-1 text-xs font-medium text-primary-700 hover:text-primary-800"
            >
              All logs <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {!audit?.items?.length ? (
            <p className="mt-4 text-sm text-ink-500">No recorded activity yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-ink-100 text-sm">
              {audit.items.map((log) => (
                <li key={log.id} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink-800">
                      {log.action.replace(/_/g, ' ')}
                    </p>
                    <p className="text-xs text-ink-500">
                      {log.entity_type} - {log.user_name || 'System'}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-ink-400">
                    {formatDateTime(log.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
