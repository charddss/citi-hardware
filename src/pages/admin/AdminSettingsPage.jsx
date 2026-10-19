import { useState } from 'react'
import { Loader2, MapPin, Save, Settings2, Store, Tags } from 'lucide-react'
import { useSettings } from '../../hooks/useCatalog.js'
import { useUpdateSettings } from '../../hooks/useAdmin.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { useToast } from '../../context/ToastContext.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Input, Textarea } from '../../components/ui/FormFields.jsx'
import { ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { errorMessage } from '../../services/errors.js'

const FIELD_HINTS = {
  store_latitude: 'Decimal degrees, e.g. 8.2317. Leave empty until the exact location is verified.',
  store_longitude: 'Decimal degrees, e.g. 124.2464. Leave empty until the exact location is verified.',
  reservation_expiration_hours: 'Hours before an unconfirmed reservation auto-expires.',
  quotation_expiry_days: 'Days before a prepared quotation auto-expires.',
  default_low_stock_threshold: 'Fallback threshold for newly created products.',
  staff_registration_code:
    'Code customers must enter to register as staff or admin. Hide this from customers.',
}

function SettingsForm({ initial, canEdit }) {
  const toast = useToast()
  const updateSettings = useUpdateSettings()
  const [values, setValues] = useState({ ...initial })
  const [error, setError] = useState('')

  const dirty = Object.keys(values).some((key) => String(values[key]) !== String(initial[key] ?? ''))
  const busy = updateSettings.isPending

  function set(key, value) {
    setValues((current) => ({ ...current, [key]: value }))
    setError('')
  }

  async function onSubmit(event) {
    event.preventDefault()
    for (const key of ['reservation_expiration_hours', 'quotation_expiry_days', 'default_low_stock_threshold']) {
      const num = Number(values[key])
      if (!Number.isInteger(num) || num < 0) {
        setError('Operational settings must be whole numbers of zero or greater.')
        return
      }
    }
    for (const key of ['store_latitude', 'store_longitude']) {
      const raw = String(values[key] || '').trim()
      if (raw !== '' && (Number.isNaN(Number(raw)) || Number(raw) < -90 || Number(raw) > 90)) {
        setError('Coordinates must be valid numbers.')
        return
      }
    }
    try {
      const parsed = JSON.parse(values.promotions || '[]')
      if (!Array.isArray(parsed)) throw new Error('not array')
    } catch {
      setError('Promotions must be a JSON array, e.g. [{"title": "Sale", "subtitle": "...", "badge": "New"}].')
      return
    }
    try {
      await updateSettings.mutateAsync(values)
      toast.success('Store settings saved.')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <Store className="h-4 w-4 text-primary-600" />
            <h2 className="text-sm font-semibold text-ink-900">Store information</h2>
          </div>
          <div className="mt-4 space-y-4">
            <Input
              label="Store name"
              value={values.store_name || ''}
              disabled={!canEdit || busy}
              onChange={(e) => set('store_name', e.target.value)}
            />
            <Textarea
              label="Store address"
              rows={2}
              value={values.store_address || ''}
              disabled={!canEdit || busy}
              onChange={(e) => set('store_address', e.target.value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Phone"
                value={values.store_phone || ''}
                disabled={!canEdit || busy}
                onChange={(e) => set('store_phone', e.target.value)}
              />
              <Input
                label="Operating hours"
                value={values.store_hours || ''}
                disabled={!canEdit || busy}
                onChange={(e) => set('store_hours', e.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-primary-600" />
            <h2 className="text-sm font-semibold text-ink-900">Map coordinates (optional)</h2>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Input
              label="Latitude"
              value={values.store_latitude || ''}
              hint={FIELD_HINTS.store_latitude}
              disabled={!canEdit || busy}
              onChange={(e) => set('store_latitude', e.target.value)}
            />
            <Input
              label="Longitude"
              value={values.store_longitude || ''}
              hint={FIELD_HINTS.store_longitude}
              disabled={!canEdit || busy}
              onChange={(e) => set('store_longitude', e.target.value)}
            />
          </div>
          <p className="mt-3 rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-500">
            When empty, the Store Location page shows the placeholder address and external
            directions links instead of a live map pin.
          </p>
        </section>

        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-primary-600" />
            <h2 className="text-sm font-semibold text-ink-900">Operational settings</h2>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Input
              label="Reservation expiry (hours)"
              type="number"
              min="0"
              value={values.reservation_expiration_hours || ''}
              hint={FIELD_HINTS.reservation_expiration_hours}
              disabled={!canEdit || busy}
              onChange={(e) => set('reservation_expiration_hours', e.target.value)}
            />
            <Input
              label="Quotation expiry (days)"
              type="number"
              min="0"
              value={values.quotation_expiry_days || ''}
              hint={FIELD_HINTS.quotation_expiry_days}
              disabled={!canEdit || busy}
              onChange={(e) => set('quotation_expiry_days', e.target.value)}
            />
            <Input
              label="Default low-stock threshold"
              type="number"
              min="0"
              value={values.default_low_stock_threshold || ''}
              hint={FIELD_HINTS.default_low_stock_threshold}
              disabled={!canEdit || busy}
              onChange={(e) => set('default_low_stock_threshold', e.target.value)}
            />
          </div>
          <div className="mt-4">
            <Input
              label="Staff/admin registration code"
              value={values.staff_registration_code || ''}
              hint={FIELD_HINTS.staff_registration_code}
              disabled={!canEdit || busy}
              onChange={(e) => set('staff_registration_code', e.target.value)}
            />
          </div>
        </section>

        <section className="rounded-xl border border-ink-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <Tags className="h-4 w-4 text-primary-600" />
            <h2 className="text-sm font-semibold text-ink-900">Homepage promotions (JSON)</h2>
          </div>
          <Textarea
            className="mt-4"
            rows={7}
            value={values.promotions || '[]'}
            hint='JSON array of { "title", "subtitle", "badge" }. Empty array hides the section.'
            disabled={!canEdit || busy}
            onChange={(e) => set('promotions', e.target.value)}
          />
        </section>
      </div>

      {error && (
        <p className="mt-4 rounded-lg border border-primary-200 bg-primary-50 px-4 py-3 text-sm font-medium text-primary-700">
          {error}
        </p>
      )}

      <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-ink-200 bg-ink-50 px-5 py-4">
        <p className="text-sm text-ink-600">
          {canEdit
            ? dirty
              ? 'You have unsaved changes.'
              : 'All changes saved.'
            : 'Only administrators can change store settings. You are viewing in read-only mode.'}
        </p>
        <Button
          type="submit"
          disabled={!canEdit || busy || !dirty}
          loading={busy}
          title={canEdit ? undefined : 'Admin role required'}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save settings
        </Button>
      </div>
    </form>
  )
}

export default function AdminSettingsPage() {
  const { role } = useAuth()
  const { data: settings, isLoading, isError, error, refetch } = useSettings()

  if (isLoading) return <PageLoading label="Loading settings..." />
  if (isError || !settings) {
    return (
      <ErrorState title="Could not load settings" description={error?.message} onRetry={refetch} />
    )
  }

  const canEdit = role === 'admin'

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink-900">Store settings</h1>
          <p className="mt-1 text-sm text-ink-500">
            Store info shown to customers, operational expiries, and homepage promotions.
          </p>
        </div>
        {!canEdit && (
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-600/20 ring-inset">
            Read-only (staff)
          </span>
        )}
      </div>

      <div className="mt-6">
        <SettingsForm key={JSON.stringify(settings)} initial={settings} canEdit={canEdit} />
      </div>
    </div>
  )
}
