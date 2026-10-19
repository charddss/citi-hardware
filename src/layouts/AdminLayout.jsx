import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Menu, User } from 'lucide-react'
import { AdminSidebar } from '../components/layout/AdminSidebar.jsx'
import { DemoBanner } from '../components/layout/DemoBanner.jsx'
import { useAuth } from '../context/AuthContext.jsx'

const TITLES = {
  '/admin': 'Dashboard',
  '/admin/products': 'Product Management',
  '/admin/categories': 'Category Management',
  '/admin/inventory': 'Inventory Management',
  '/admin/inventory/movements': 'Stock Movement History',
  '/admin/quotations': 'Quotation Management',
  '/admin/reservations': 'Reservation Management',
  '/admin/customers': 'Customer Management',
  '/admin/reports': 'Reports',
  '/admin/audit-logs': 'Audit Logs',
  '/admin/settings': 'Admin Settings',
}

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { profile } = useAuth()
  const { pathname } = useLocation()

  const title =
    Object.entries(TITLES)
      .sort((a, b) => b[0].length - a[0].length)
      .find(([key]) => pathname.startsWith(key))?.[1] || 'Admin'

  return (
    <div className="flex min-h-screen flex-col bg-ink-50">
      <DemoBanner />
      <div className="flex flex-1">
        <AdminSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-ink-200 bg-white px-4 py-3">
            <button
              type="button"
              className="rounded-lg p-2 text-ink-600 hover:bg-ink-100 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-bold text-ink-900">{title}</h1>
            <div className="ml-auto flex items-center gap-2 rounded-lg border border-ink-200 px-3 py-1.5">
              <User className="h-4 w-4 text-ink-500" />
              <span className="max-w-40 truncate text-sm font-medium text-ink-700">
                {profile?.full_name || 'Admin'}
              </span>
              <span className="rounded bg-ink-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-ink-600">
                {profile?.role || 'admin'}
              </span>
            </div>
          </header>
          <main className="flex-1 p-4 sm:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
