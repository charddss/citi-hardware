import { Link } from 'react-router-dom'
import { ArrowRight, ClipboardList, Plus } from 'lucide-react'
import { useMyQuotations } from '../../hooks/useCustomerOrders.js'
import { Button } from '../../components/ui/Button.jsx'
import { StatusBadge } from '../../components/ui/Badge.jsx'
import { EmptyState, ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { formatDateTime, formatPrice, relativeExpiry } from '../../utils/format.js'

export default function MyQuotationsPage() {
  const { data: quotations, isLoading, isError, error, refetch } = useMyQuotations()

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">My Quotations</h1>
          <p className="mt-1 text-sm text-ink-600">
            Track price requests you have submitted to CitiHardware.
          </p>
        </div>
        <Link to="/products">
          <Button type="button" variant="outline">
            <Plus className="h-4 w-4" /> Request another
          </Button>
        </Link>
      </div>

      <div className="mt-6">
        {isLoading ? (
          <PageLoading label="Loading quotations..." />
        ) : isError ? (
          <ErrorState
            title="Could not load your quotations"
            description={error?.message}
            onRetry={refetch}
          />
        ) : !quotations?.length ? (
          <EmptyState
            icon={ClipboardList}
            title="No quotations yet"
            description="Add products to your cart and submit a quotation request - official pricing will appear here."
            action={
              <Link to="/products">
                <Button type="button">
                  Browse products <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            }
          />
        ) : (
          <ul className="space-y-3">
            {quotations.map((quotation) => (
              <li key={quotation.id}>
                <Link
                  to={`/quotation/${quotation.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-200 bg-white p-4 transition-shadow hover:shadow-sm"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink-900">
                        {quotation.quotation_number}
                      </span>
                      <StatusBadge status={quotation.status} />
                    </div>
                    <p className="mt-1 text-xs text-ink-500">
                      {formatDateTime(quotation.created_at)} -{' '}
                      {quotation.items?.length || 0} item
                      {(quotation.items?.length || 0) === 1 ? '' : 's'}
                      {quotation.expires_at &&
                        ['pending', 'under_review'].includes(quotation.status) &&
                        ` - ${relativeExpiry(quotation.expires_at)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-xs text-ink-500">Total</p>
                      <p className="font-bold text-primary-700">
                        {formatPrice(quotation.total_amount)}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-ink-400" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
