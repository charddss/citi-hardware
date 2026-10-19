import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { KeyRound, MailCheck } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Input } from '../../components/ui/FormFields.jsx'
import { loginSchema } from '../../utils/validators.js'
import { errorMessage } from '../../services/errors.js'

const emailOnlySchema = loginSchema.pick({ email: true })

export default function ForgotPasswordPage() {
  const { sendPasswordReset } = useAuth()
  const [serverError, setServerError] = useState('')
  const [sentTo, setSentTo] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(emailOnlySchema),
    defaultValues: { email: '' },
  })

  async function onSubmit(values) {
    setServerError('')
    try {
      await sendPasswordReset(values.email)
      setSentTo(values.email)
    } catch (error) {
      setServerError(errorMessage(error))
    }
  }

  if (sentTo) {
    return (
      <div className="mx-auto flex max-w-md flex-col px-4 py-12">
        <div className="rounded-xl border border-ink-200 bg-white p-6 text-center shadow-sm sm:p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <MailCheck className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-ink-900">Reset link sent</h1>
          <p className="mt-2 text-sm text-ink-600">
            If an account exists for <strong>{sentTo}</strong>, a password reset link is on its
            way. The link expires shortly - check your inbox (and spam folder).
          </p>
          <Link to="/login" className="mt-6 inline-block">
            <Button type="button">Back to sign in</Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12">
      <div className="rounded-xl border border-ink-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-primary-700">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-ink-900">Reset your password</h1>
            <p className="text-sm text-ink-500">
              Enter your email and we will send you a reset link.
            </p>
          </div>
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

          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register('email')}
          />

          <Button type="submit" className="w-full" loading={isSubmitting}>
            Send reset link
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-600">
          Remembered it?{' '}
          <Link to="/login" className="font-medium text-primary-700 hover:text-primary-800">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
