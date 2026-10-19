import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, ShieldCheck, Users } from 'lucide-react'
import { useCustomers, useSetUserActive, useSetUserRole } from '../../hooks/useAdmin.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { useToast } from '../../context/ToastContext.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { ConfirmDialog } from '../../components/ui/Modal.jsx'
import { EmptyState, ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { Pagination } from '../../components/admin/Pagination.jsx'
import { formatDateTime } from '../../utils/format.js'
import { errorMessage } from '../../services/errors.js'

const ROLES = [
  { value: '', label: 'All roles' },
  { value: 'customer', label: 'Customer' },
  { value: 'staff', label: 'Staff' },
  { value: 'admin', label: 'Admin' },
]

const ROLE_TONES = { customer: 'neutral', staff: 'info', admin: 'danger' }

export default function AdminCustomersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuth()
  const toast = useToast()
  const role = searchParams.get('role') || ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const [searchDraft, setSearchDraft] = useState(searchParams.get('q') || '')
  const [prompt, setPrompt] = useState(null)

  const filters = { q: searchParams.get('q') || '', role, page, pageSize: 20 }
  const { data, isLoading, isError, error, refetch } = useCustomers(filters)
  const setUserRole = useSetUserRole()
  const setUserActive = useSetUserActive()

  function updateParams(patch) {
    const next = new URLSearchParams(searchParams)
    Object.entries(patch).forEach(([key, value]) => {
      if (value === '' || value == null) next.delete(key)
      else next.set(key, String(value))
    })
    if (!('page' in patch)) next.delete('page')
    setSearchParams(next, { replace: true })
  }

  function askRoleChange(profile, nextRole) {
    if (nextRole === profile.role) return
    setPrompt({
      kind: 'role',
      profile,
      nextRole,
      title: 'Change access role?',
      message: `${profile.full_name || profile.email} will become a "${nextRole}". Staff can manage the store; admins can also change settings and roles.`,
    })
  }

  function askToggleActive(profile) {
    setPrompt({
      kind: 'active',
      profile,
      title: profile.is_active ? 'Suspend this account?' : 'Restore this account?',
      message: profile.is_active
        ? 'They will be blocked from signing in until restored.'
        : 'They will be able to sign in again.',
      danger: profile.is_active,
    })
  }

  async function applyPrompt() {
    if (!prompt) return
    try {
      if (prompt.kind === 'role') {
        await setUserRole.mutateAsync({ userId: prompt.profile.id, role: prompt.nextRole })
        toast.success(
          `${prompt.profile.full_name || prompt.profile.email} is now "${prompt.nextRole}".`,
        )
      } else {
        await setUserActive.mutateAsync({
          userId: prompt.profile.id,
          active: !prompt.profile.is_active,
        })
        toast.success(
          prompt.profile.is_active
            ? 'Account suspended.'
            : 'Account restored. They can sign in again.',
        )
      }
      setPrompt(null)
      refetch()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const items = data?.items || []
  const busy = setUserRole.isPending || setUserActive.isPending

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-ink-600">
          {isLoading
            ? 'Loading...'
            : `${data?.total ?? 0} account${(data?.total ?? 0) === 1 ? '' : 's'}`}
        </p>
        <div className="flex flex-wrap gap-2">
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
                placeholder="Search name or email..."
                aria-label="Search customers"
                className="w-60 rounded-lg border border-ink-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
              />
            </div>
            <Button type="submit" variant="outline">
              Search
            </Button>
          </form>
          <select
            value={role}
            onChange={(e) => updateParams({ role: e.target.value })}
            aria-label="Filter by role"
            className="rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm text-ink-700 focus:border-primary-500 focus:outline-none"
          >
            {ROLES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4">
        {isLoading ? (
          <PageLoading label="Loading accounts..." />
        ) : isError ? (
          <ErrorState
            title="Could not load accounts"
            description={error?.message}
            onRetry={refetch}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No accounts found"
            description="Registered customers and staff accounts will appear here."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-ink-200 bg-white">
            <table className="w-full min-w-[880px] text-sm">
              <thead>
                <tr className="border-b border-ink-200 bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((profile) => {
                  const isSelf = profile.id === user?.id
                  return (
                    <tr key={profile.id} className="hover:bg-ink-50/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-100 text-xs font-bold text-primary-700">
                            {(profile.full_name || profile.email || '?').slice(0, 1).toUpperCase()}
                          </span>
                          <div>
                            <p className="font-semibold text-ink-900">
                              {profile.full_name || 'No name'}
                              {isSelf && (
                                <span className="ml-1 text-xs font-normal text-ink-400">(you)</span>
                              )}
                            </p>
                            <p className="text-xs text-ink-500">{profile.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-ink-600">{profile.phone || '-'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-500">
                        {formatDateTime(profile.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        {profile.is_active ? (
                          <Badge tone="success">Active</Badge>
                        ) : (
                          <Badge tone="danger">Suspended</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {isSelf ? (
                          <Badge tone={ROLE_TONES[profile.role] || 'neutral'}>{profile.role}</Badge>
                        ) : (
                          <select
                            value={profile.role}
                            onChange={(e) => askRoleChange(profile, e.target.value)}
                            aria-label={`Role for ${profile.full_name || profile.email}`}
                            className="rounded-lg border border-ink-300 bg-white px-2 py-1.5 text-xs font-medium capitalize text-ink-700 focus:border-primary-500 focus:outline-none"
                          >
                            <option value="customer">customer</option>
                            <option value="staff">staff</option>
                            <option value="admin">admin</option>
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!isSelf && (
                          <Button
                            type="button"
                            variant={profile.is_active ? 'ghost' : 'outline'}
                            size="sm"
                            onClick={() => askToggleActive(profile)}
                          >
                            {profile.is_active ? 'Suspend' : 'Restore'}
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <div className="px-4 pb-4">
              <Pagination
                page={data?.page || page}
                total={data?.total || 0}
                pageSize={data?.pageSize || 20}
                onPage={(next) => updateParams({ page: next })}
              />
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-lg border border-ink-200 bg-ink-50 px-4 py-3 text-xs text-ink-500">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
        <p>
          Role changes take effect on the user&apos;s next page load. At least one admin must remain
          in the system, and you cannot change your own role here.
        </p>
      </div>

      <ConfirmDialog
        open={Boolean(prompt)}
        onClose={busy ? undefined : () => setPrompt(null)}
        onConfirm={applyPrompt}
        title={prompt?.title || ''}
        message={prompt?.message || ''}
        confirmLabel={prompt?.kind === 'role' ? 'Change role' : 'Confirm'}
        danger={Boolean(prompt?.danger) || prompt?.nextRole === 'admin'}
        loading={busy}
      />
    </div>
  )
}
