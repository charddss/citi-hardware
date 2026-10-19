import { Link } from 'react-router-dom'
import { Hammer, Phone, MapPin, Clock } from 'lucide-react'
import { DEFAULT_SETTINGS } from '../../services/demo/db.js'

export function Footer() {
  return (
    <footer className="mt-16 border-t border-ink-800 bg-ink-900 text-ink-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white">
              <Hammer className="h-4 w-4" />
            </span>
            <span className="text-lg font-extrabold text-white">CitiHardware</span>
          </div>
          <p className="mt-3 text-sm leading-relaxed">
            Store and stock availability system with online product reservation. Sample product
            data is used for demonstration until authorized inventory is connected.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-white">Browse</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/products" className="hover:text-white">Product Catalog</Link></li>
            <li><Link to="/cart" className="hover:text-white">Quotation Cart</Link></li>
            <li><Link to="/my-reservations" className="hover:text-white">My Reservations</Link></li>
            <li><Link to="/store-location" className="hover:text-white">Store Location</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-white">Support</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/login" className="hover:text-white">Customer Login</Link></li>
            <li><Link to="/register" className="hover:text-white">Create Account</Link></li>
            <li><Link to="/forgot-password" className="hover:text-white">Reset Password</Link></li>
            <li><Link to="/history" className="hover:text-white">Order History</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-white">Store Info</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-400" />
              <span>{DEFAULT_SETTINGS.store_address}</span>
            </li>
            <li className="flex gap-2">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary-400" />
              <span>{DEFAULT_SETTINGS.store_phone}</span>
            </li>
            <li className="flex gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary-400" />
              <span>{DEFAULT_SETTINGS.store_hours}</span>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-ink-800 py-4">
        <p className="mx-auto max-w-7xl px-4 text-center text-xs sm:px-6">
          &copy; {new Date().getFullYear()} CitiHardware System (demonstration project). Not
          affiliated with or connected to a live inventory system unless authorized.
        </p>
      </div>
    </footer>
  )
}
