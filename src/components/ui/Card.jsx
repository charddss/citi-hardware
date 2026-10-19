export function StatCard({ label, value, icon: Icon, hint, tone = 'default', className = '' }) {
  const tones = {
    default: 'bg-white border-ink-200 text-ink-900',
    primary: 'bg-primary-50 border-primary-200 text-primary-800',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    warning: 'bg-amber-50 border-amber-200 text-amber-800',
    dark: 'bg-ink-900 border-ink-900 text-white',
  }
  return (
    <div
      className={`flex items-start justify-between rounded-xl border p-4 shadow-sm ${tones[tone] || tones.default} ${className}`}
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide opacity-75">{label}</p>
        <p className="mt-1 text-2xl font-bold">{value}</p>
        {hint && <p className="mt-1 text-xs opacity-75">{hint}</p>}
      </div>
      {Icon && (
        <div className="rounded-lg bg-black/5 p-2">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
    </div>
  )
}

export function Card({ title, actions, children, className = '' }) {
  return (
    <section className={`rounded-xl border border-ink-200 bg-white shadow-sm ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-200 px-5 py-4">
          {title && <h2 className="text-base font-semibold text-ink-900">{title}</h2>}
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  )
}
