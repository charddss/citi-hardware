import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FileClock, Search } from 'lucide-react'
import { useAuditLogs } from '../../hooks/useAdmin.js'
import { Button } from '../../components/ui/Button.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { EmptyState, ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { Pagination } from '../../components/admin/Pagination.jsx'
import { formatDateTime } from '../../utils/format.js'

const ACTION_TONES = {
  reservation: 'info',
  quotation: 'info',
  stock: 'warning',
  product: 'neutral',
  user: 'success',
  settings: 'danger',
}

function toneFor(action = '') {
  if (action.startsWith('reservation')) return ACTION_TONES.reservation
  if (action.startsWith('quotation')) return ACTION_TONES.quotation
  if (action.startsWith('stock')) return ACTION_TONES.stock
  if (action.startsWith('product') || action.includes('product')) return ACTION_TONES.product
  if (action.startsWith('user') || action.includes('user') || action.includes('role'))
    return ACTION_TONES.user
  if (action.includes('settings')) return ACTION_TONES.settings
  return 'neutral'
}

export default function AdminAuditLogsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const [searchDraft, setSearchDraft] = useState(searchParams.get('q') || '')

  const filters = { q: searchParams.get('q') || '', page, pageSize: 25 }
  const { data, isLoading, isError, error, refetch } = useAuditLogs(filters)

  function updateParams(patch) {
    const next = new URLSearchParams(searchParams)
    Object.entries(patch).forEach(([key, value]) => {
      if (value === '' || value == null) next.delete(key)
      else next.set(key, String(value))
    })
    if (!('page' in patch)) next.delete('page')
    setSearchParams(next, { replace: true })
  }

  const items = data?.items || []

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-ink-600">
          {isLoading ? 'Loading...' : `${data?.total ?? 0} log${(data?.total ?? 0) === 1 ? '' : 's'}`}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            updateParams({ q: searchDraft.trim() })
          }}
          className="flex gap-2"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search action or entity..."
              aria-label="Search audit logs"
              className="w-64 rounded-lg border border-ink-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
            />
          </div>
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
      </div>

      <div className="mt-4">
        {isLoading ? (
          <PageLoading label="Loading audit logs..." />
        ) : isError ? (
          <ErrorState
            title="Could not load audit logs"
            description={error?.message}
            onRetry={refetch}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={FileClock}
            title="No audit entries"
            description="Staff actions such as reservation confirmations and stock moves are recorded here."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-ink-200 bg-white">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-ink-200 bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
                  <th className="px-4 py-3">When</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Performed by</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((log) => (
                  <tr key={log.id} className="hover:bg-ink-50/60">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-500">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={toneFor(log.action)}>
                        {String(log.action || '').replaceAll('_', ' ')}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium capitalize text-ink-800">{log.entity_type}</p>
                      {log.entity_id && (
                        <p className="max-w-[140px] truncate font-mono text-ink-400">
                          {log.entity_id}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-ink-800">
                      {log.user_name || log.profiles?.full_name || 'System'}
                    </td>
                    <td className="max-w-[320px] px-4 py-3">
                      {log.details && Object.keys(log.details).length > 0 ? (
                        <pre className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words rounded bg-ink-50 px-2 py-1 font-mono text-[11px] leading-relaxed text-ink-600">
                          {JSON.stringify(log.details, null, 2)}
                        </pre>
                      ) : (
                        <span className="text-xs text-ink-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 pb-4">
              <Pagination
                page={data?.page || page}
                total={data?.total || 0}
                pageSize={data?.pageSize || 25}
                onPage={(next) => updateParams({ page: next })}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
