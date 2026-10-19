const base =
  'block w-full rounded-lg border bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-2 focus:outline-offset-1 focus:outline-primary-600 disabled:bg-ink-50 disabled:text-ink-500'

const normal = 'border-ink-300'
const invalid = 'border-primary-500'

export function Input({ label, error, hint, id, className = '', ...props }) {
  const inputId = id || props.name
  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink-700">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`${base} ${error ? invalid : normal}`}
        aria-invalid={error ? 'true' : undefined}
        {...props}
      />
      {hint && !error && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-primary-600">{error}</p>}
    </div>
  )
}

export function Textarea({ label, error, hint, id, className = '', rows = 4, ...props }) {
  const inputId = id || props.name
  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink-700">
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        rows={rows}
        className={`${base} ${error ? invalid : normal}`}
        aria-invalid={error ? 'true' : undefined}
        {...props}
      />
      {hint && !error && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-primary-600">{error}</p>}
    </div>
  )
}

export function Select({ label, error, hint, id, className = '', children, ...props }) {
  const inputId = id || props.name
  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink-700">
          {label}
        </label>
      )}
      <select
        id={inputId}
        className={`${base} ${error ? invalid : normal}`}
        aria-invalid={error ? 'true' : undefined}
        {...props}
      >
        {children}
      </select>
      {hint && !error && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-primary-600">{error}</p>}
    </div>
  )
}
