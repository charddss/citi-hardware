import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Check, Menu, User } from 'lucide-react'
import { AdminSidebar } from '../components/layout/AdminSidebar.jsx'
import { DemoBanner } from '../components/layout/DemoBanner.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useNotificationsSubscription,
} from '../hooks/useAdmin.js'
import { formatDateTime } from '../utils/format.js'

const TITLES = {
  '/admin': 'Dashboard',
  '/admin/products': 'Product Management',
  '/admin/categories': 'Category Management',
  '/admin/inventory': 'Inventory Management',
  '/admin/inventory/movements': 'Stock Movement History',
  '/admin/reservations': 'Reservation Management',
  '/admin/customers': 'Customer Management',
  '/admin/reports': 'Reports',
  '/admin/audit-logs': 'Audit Logs',
  '/admin/settings': 'Admin Settings',
}

function NotificationBell() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const { data } = useNotifications()
  const markRead = useMarkNotificationRead()
  const markAll = useMarkAllNotificationsRead()
  const containerRef = useRef(null)

  const items = data?.items || []
  const unread = data?.unread ?? 0

  useEffect(() => {
    if (!open) return
    function handleOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  function openItem(notification) {
    if (!notification.read_at) markRead.mutate(notification.id)
    if (notification.entity_type === 'reservation' && notification.entity_id) {
      navigate(`/admin/reservations/${notification.entity_id}`)
    }
    setOpen(false)
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={unread > 0 ? `Notifications (${unread} unread)` : 'Notifications'}
        aria-expanded={open}
        className="relative rounded-lg p-2 text-ink-600 hover:bg-ink-100"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-600 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-ink-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-2.5">
            <p className="text-sm font-semibold text-ink-900">Notifications</p>
            <button
              type="button"
              disabled={unread === 0 || markAll.isPending}
              onClick={() => markAll.mutate()}
              className="flex items-center gap-1 text-xs font-medium text-primary-700 hover:text-primary-800 disabled:text-ink-300"
            >
              <Check className="h-3.5 w-3.5" /> Mark all read
            </button>
          </div>

          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-ink-500">No notifications yet.</p>
          ) : (
            <ul className="max-h-80 divide-y divide-ink-100 overflow-y-auto">
              {items.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    onClick={() => openItem(notification)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-ink-50 ${
                      notification.read_at ? '' : 'bg-primary-50/60'
                    }`}
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        notification.read_at ? 'bg-ink-200' : 'bg-primary-600'
                      }`}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-ink-900">
                        {notification.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-ink-600">
                        {notification.body}
                      </span>
                      <span className="mt-1 block text-[11px] text-ink-400">
                        {formatDateTime(notification.created_at)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { profile } = useAuth()
  const { pathname } = useLocation()
  useNotificationsSubscription()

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
            <div className="ml-auto flex items-center gap-2">
              <NotificationBell />
              <div className="flex items-center gap-2 rounded-lg border border-ink-200 px-3 py-1.5">
                <User className="h-4 w-4 text-ink-500" />
                <span className="max-w-40 truncate text-sm font-medium text-ink-700">
                  {profile?.full_name || 'Admin'}
                </span>
                <span className="rounded bg-ink-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-ink-600">
                  {profile?.role || 'admin'}
                </span>
              </div>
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
