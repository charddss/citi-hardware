import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Hammer,
  Search,
  ShoppingCart,
  Menu,
  X,
  User,
  ChevronDown,
  Package,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MapPin,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { useCart } from '../../context/CartContext.jsx'

const navLinkClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-primary-50 text-primary-700' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900'
  }`

export function Header() {
  const { user, profile, isAdmin, signOut } = useAuth()
  const { count } = useCart()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [query, setQuery] = useState('')

  function submitSearch(e) {
    e.preventDefault()
    navigate(`/products?q=${encodeURIComponent(query.trim())}`)
    setMenuOpen(false)
  }

  async function handleSignOut() {
    await signOut()
    setAccountOpen(false)
    setMenuOpen(false)
    navigate('/')
  }

  const links = (
    <>
      <NavLink to="/" className={navLinkClass} end onClick={() => setMenuOpen(false)}>
        Home
      </NavLink>
      <NavLink to="/products" className={navLinkClass} onClick={() => setMenuOpen(false)}>
        Products
      </NavLink>
      <NavLink to="/store-location" className={navLinkClass} onClick={() => setMenuOpen(false)}>
        <span className="flex items-center gap-1">
          <MapPin className="h-4 w-4" /> Store Location
        </span>
      </NavLink>
    </>
  )

  return (
    <header className="sticky top-0 z-50 border-b border-ink-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2" onClick={() => setMenuOpen(false)}>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-600 text-white">
            <Hammer className="h-5 w-5" />
          </span>
          <span className="leading-tight">
            <span className="block text-lg font-extrabold tracking-tight text-ink-900">
              CitiHardware
            </span>
            <span className="block text-[11px] font-medium text-ink-500">Iligan - Tibanga</span>
          </span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 md:flex">{links}</nav>

        <form onSubmit={submitSearch} className="ml-auto hidden max-w-xs flex-1 lg:flex">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products..."
              aria-label="Search products"
              className="w-full rounded-lg border border-ink-300 bg-ink-50 py-2 pl-9 pr-3 text-sm focus:bg-white focus:outline-2 focus:outline-primary-600"
            />
          </div>
        </form>

        <Link
          to="/cart"
          className="relative ml-auto rounded-lg p-2 text-ink-600 hover:bg-ink-100 lg:ml-2"
          aria-label={`Quotation cart with ${count} items`}
        >
          <ShoppingCart className="h-5 w-5" />
          {count > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-600 px-1 text-[10px] font-bold text-white">
              {count > 99 ? '99+' : count}
            </span>
          )}
        </Link>

        {user ? (
          <div className="relative hidden md:block">
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-ink-700 hover:bg-ink-100"
            >
              <User className="h-4 w-4" />
              <span className="max-w-28 truncate">{profile?.full_name || 'Account'}</span>
              <ChevronDown className="h-4 w-4" />
            </button>
            {accountOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl border border-ink-200 bg-white p-1.5 shadow-lg">
                <div className="border-b border-ink-100 px-3 py-2">
                  <p className="truncate text-sm font-semibold text-ink-900">{profile?.full_name}</p>
                  <p className="truncate text-xs text-ink-500">{profile?.email}</p>
                </div>
                <AccountLink to="/my-quotations" icon={ClipboardList} onClick={() => setAccountOpen(false)}>
                  My Quotations
                </AccountLink>
                <AccountLink to="/my-reservations" icon={Package} onClick={() => setAccountOpen(false)}>
                  My Reservations
                </AccountLink>
                <AccountLink to="/history" icon={ClipboardList} onClick={() => setAccountOpen(false)}>
                  Order History
                </AccountLink>
                <AccountLink to="/profile" icon={User} onClick={() => setAccountOpen(false)}>
                  Profile
                </AccountLink>
                {isAdmin && (
                  <AccountLink to="/admin" icon={LayoutDashboard} onClick={() => setAccountOpen(false)}>
                    Admin Dashboard
                  </AccountLink>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-primary-700 hover:bg-primary-50"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="hidden items-center gap-2 md:flex">
            <Link
              to="/login"
              className="rounded-lg px-3 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-100"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-primary-600 px-3 py-2 text-sm font-semibold text-white hover:bg-primary-700"
            >
              Register
            </Link>
          </div>
        )}

        <button
          type="button"
          className="rounded-lg p-2 text-ink-600 hover:bg-ink-100 md:hidden"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <div className="border-t border-ink-200 bg-white px-4 py-3 md:hidden">
          <form onSubmit={submitSearch} className="mb-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products..."
                aria-label="Search products"
                className="w-full rounded-lg border border-ink-300 bg-ink-50 py-2 pl-9 pr-3 text-sm focus:bg-white focus:outline-2 focus:outline-primary-600"
              />
            </div>
          </form>
          <div className="flex flex-col gap-1">{links}</div>
          <div className="mt-3 flex flex-col gap-2 border-t border-ink-100 pt-3">
            {user ? (
              <>
                <Link to="/my-quotations" className="text-sm font-medium text-ink-700" onClick={() => setMenuOpen(false)}>
                  My Quotations
                </Link>
                <Link to="/my-reservations" className="text-sm font-medium text-ink-700" onClick={() => setMenuOpen(false)}>
                  My Reservations
                </Link>
                <Link to="/profile" className="text-sm font-medium text-ink-700" onClick={() => setMenuOpen(false)}>
                  Profile
                </Link>
                {isAdmin && (
                  <Link to="/admin" className="text-sm font-medium text-ink-700" onClick={() => setMenuOpen(false)}>
                    Admin Dashboard
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="text-left text-sm font-semibold text-primary-700"
                >
                  Sign out
                </button>
              </>
            ) : (
              <div className="flex gap-2">
                <Link
                  to="/login"
                  className="flex-1 rounded-lg border border-ink-300 px-3 py-2 text-center text-sm font-semibold text-ink-700"
                  onClick={() => setMenuOpen(false)}
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="flex-1 rounded-lg bg-primary-600 px-3 py-2 text-center text-sm font-semibold text-white"
                  onClick={() => setMenuOpen(false)}
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  )
}

function AccountLink({ to, icon: Icon, children, onClick }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-700 hover:bg-ink-100"
    >
      <Icon className="h-4 w-4" /> {children}
    </Link>
  )
}
