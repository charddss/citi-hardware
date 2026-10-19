import { AlertTriangle, Inbox } from 'lucide-react'
import { Button } from './Button.jsx'
import { Spinner } from './Spinner.jsx'

export function EmptyState({ icon: Icon = Inbox, title, description, action, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-ink-300 bg-ink-50/50 px-6 py-14 text-center ${className}`}
    >
      <Icon className="h-10 w-10 text-ink-400" aria-hidden="true" />
      <h3 className="text-base font-semibold text-ink-800">{title}</h3>
      {description && <p className="max-w-md text-sm text-ink-500">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function ErrorState({ title = 'Something went wrong', description, onRetry, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-primary-200 bg-primary-50 px-6 py-12 text-center ${className}`}
    >
      <AlertTriangle className="h-10 w-10 text-primary-500" aria-hidden="true" />
      <h3 className="text-base font-semibold text-primary-800">{title}</h3>
      {description && <p className="max-w-md text-sm text-primary-700">{description}</p>}
      {onRetry && (
        <Button variant="outline" className="mt-2" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export function PageLoading({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-ink-500">
      <Spinner className="h-8 w-8 text-primary-600" />
      <p className="text-sm">{label}</p>
    </div>
  )
}
