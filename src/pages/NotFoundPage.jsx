import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center px-4 py-24 text-center">
      <Compass className="h-12 w-12 text-primary-500" />
      <h1 className="mt-4 text-3xl font-bold text-ink-900">Page not found</h1>
      <p className="mt-2 text-ink-600">
        The page you are looking for does not exist or may have been moved.
      </p>
      <Link
        to="/"
        className="mt-6 rounded-lg bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700"
      >
        Back to home
      </Link>
    </div>
  )
}
