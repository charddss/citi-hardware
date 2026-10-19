import { NavLink, Link } from 'react-router-dom'
import {
  LayoutDashboard,
  Package,
  Tags,
  Boxes,
  History,
  ClipboardList,
  CalendarCheck,
  Users,
  BarChart3,
  ScrollText,
  Settings,
  ArrowLeft,
  Hammer,
} from 'lucide-react'

const GROUPS = [
  {
    label: 'Overview',
    links: [{ to: '/admin', end: true, icon: LayoutDashboard, label: 'Dashboard' }],
  },
  {
    label: 'Catalog',
    links: [
      { to: '/admin/products', icon: Package, label: 'Products' },
      { to: '/admin/categories', icon: Tags, label: 'Categories' },
    ],
  },
  {
    label: 'Inventory',
    links: [
      { to: '/admin/inventory', icon: Boxes, label: 'Inventory' },
      { to: '/admin/inventory/movements', icon: History, label: 'Stock Movements' },
    ],
  },
  {
    label: 'Requests',
    links: [
      { to: '/admin/quotations', icon: ClipboardList, label: 'Quotations' },
      { to: '/admin/reservations', icon: CalendarCheck, label: 'Reservations' },
    ],
  },
  {
    label: 'People',
    links: [{ to: '/admin/customers', icon: Users, label: 'Customers' }],
  },
  {
    label: 'System',
    links: [
      { to: '/admin/reports', icon: BarChart3, label: 'Reports' },
      { to: '/admin/audit-logs', icon: ScrollText, label: 'Audit Logs' },
      { to: '/admin/settings', icon: Settings, label: 'Settings' },
    ],
  },
]

export function AdminSidebar({ open, onClose }) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-ink-950/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-ink-900 text-ink-300 transition-transform lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center gap-2 border-b border-ink-800 px-4 py-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white">
            <Hammer className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-extrabold text-white">CitiHardware</p>
            <p className="text-[11px] text-ink-400">Admin Console</p>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {GROUPS.map((group) => (
            <div key={group.label} className="mb-5">
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-ink-500">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.links.map(({ to, end, icon: Icon, label }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-primary-600 text-white'
                          : 'text-ink-300 hover:bg-ink-800 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="border-t border-ink-800 p-3">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-300 hover:bg-ink-800 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Back to store
          </Link>
        </div>
      </aside>
    </>
  )
}
