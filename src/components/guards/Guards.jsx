import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { PageLoading } from '../ui/States.jsx'

export function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoading label="Checking your session..." />
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  return children
}

export function RequireRole({ children, roles = ['admin', 'staff'] }) {
  const { user, profile, loading, isAdmin } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoading label="Checking your session..." />
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  if (!isAdmin && !roles.includes(profile?.role)) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-ink-900">Access denied</h1>
        <p className="mt-2 text-ink-600">
          You do not have permission to view the administration area.
        </p>
      </div>
    )
  }
  return children
}
