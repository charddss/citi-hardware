import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { BadgeCheck, KeyRound, LogOut, UserRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useToast } from '../../context/ToastContext.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Input } from '../../components/ui/FormFields.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { profileSchema } from '../../utils/validators.js'
import { errorMessage } from '../../services/errors.js'
import { formatDate } from '../../utils/format.js'

const ROLE_LABELS = {
  admin: 'Administrator',
  staff: 'Staff',
  customer: 'Customer',
}

export default function ProfilePage() {
  const { profile, updateProfile, signOut, sendPasswordReset, user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: profile?.full_name || '',
      phone: profile?.phone || '',
    },
  })

  async function onSubmit(values) {
    setServerError('')
    try {
      await updateProfile({ fullName: values.fullName, phone: values.phone })
      toast.success('Profile updated.')
    } catch (error) {
      setServerError(errorMessage(error))
    }
  }

  async function handleResetEmail() {
    try {
      await sendPasswordReset(user?.email || profile?.email)
      toast.success('Password reset email sent.')
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  async function handleSignOut() {
    await signOut()
    toast.info('You have been signed out.')
    navigate('/')
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-ink-900">My Profile</h1>
      <p className="mt-1 text-sm text-ink-600">
        Manage your personal details and account security.
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_260px]">
        <section className="rounded-xl border border-ink-200 bg-white p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-50 text-primary-700">
              <UserRound className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold text-ink-900">{profile?.full_name || 'CitiHardware customer'}</p>
              <p className="text-sm text-ink-500">{profile?.email || user?.email}</p>
            </div>
            <Badge tone="info" className="ml-auto">
              {ROLE_LABELS[profile?.role] || profile?.role || 'Customer'}
            </Badge>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            {serverError && (
              <div
                role="alert"
                className="rounded-lg bg-primary-50 px-3 py-2 text-sm font-medium text-primary-700"
              >
                {serverError}
              </div>
            )}

            <Input label="Full name" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
            <Input label="Mobile number" type="tel" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
            <Input label="Email address" value={profile?.email || user?.email || ''} readOnly hint="Contact support to change your email." />

            <div className="flex justify-end">
              <Button type="submit" loading={isSubmitting}>
                <BadgeCheck className="h-4 w-4" /> Save changes
              </Button>
            </div>
          </form>
        </section>

        <aside className="space-y-4">
          <div className="rounded-xl border border-ink-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-ink-900">Account</h2>
            <dl className="mt-2 space-y-1 text-xs text-ink-600">
              <div className="flex justify-between gap-2">
                <dt>Member since</dt>
                <dd className="font-medium text-ink-800">
                  {profile?.created_at ? formatDate(profile.created_at) : '-'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Role</dt>
                <dd className="font-medium text-ink-800">
                  {ROLE_LABELS[profile?.role] || profile?.role || 'Customer'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-ink-200 bg-white p-4">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink-900">
              <KeyRound className="h-4 w-4" /> Security
            </h2>
            <p className="mt-1 text-xs text-ink-500">
              We will email you a link to choose a new password.
            </p>
            <Button type="button" variant="outline" size="sm" className="mt-3 w-full" onClick={handleResetEmail}>
              Send reset email
            </Button>
          </div>

          <Button type="button" variant="ghost" className="w-full" onClick={handleSignOut}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </aside>
      </div>
    </div>
  )
}
