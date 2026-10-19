import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { UserPlus, MailCheck } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { useToast } from '../../context/ToastContext.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Input } from '../../components/ui/FormFields.jsx'
import { registerSchema } from '../../utils/validators.js'
import { errorMessage } from '../../services/errors.js'

export default function RegisterPage() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const [serverError, setServerError] = useState('')
  const [emailSentTo, setEmailSentTo] = useState('')

  const from = location.state?.from || '/'
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  })

  async function onSubmit(values) {
    setServerError('')
    try {
      const data = await signUp({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        phone: values.phone,
      })
      if (data?.user) {
        toast.success('Account created. Welcome to CitiHardware!')
        navigate(from, { replace: true })
      } else {
        // Email confirmation enabled: no session yet.
        setEmailSentTo(values.email)
      }
    } catch (error) {
      setServerError(errorMessage(error))
    }
  }

  if (emailSentTo) {
    return (
      <div className="mx-auto flex max-w-md flex-col px-4 py-12">
        <div className="rounded-xl border border-ink-200 bg-white p-6 text-center shadow-sm sm:p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <MailCheck className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-ink-900">Check your email</h1>
          <p className="mt-2 text-sm text-ink-600">
            We sent a confirmation link to <strong>{emailSentTo}</strong>. Confirm your address,
            then sign in.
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
            <UserPlus className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-ink-900">Create your account</h1>
            <p className="text-sm text-ink-500">Reserve products and request quotations online.</p>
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
            label="Full name"
            autoComplete="name"
            placeholder="Juan Dela Cruz"
            error={errors.fullName?.message}
            {...register('fullName')}
          />
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register('email')}
          />
          <Input
            label="Mobile number"
            type="tel"
            autoComplete="tel"
            placeholder="09XX XXX XXXX"
            error={errors.phone?.message}
            {...register('phone')}
          />
          <Input
            label="Password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            error={errors.password?.message}
            {...register('password')}
          />
          <Input
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <Button type="submit" className="w-full" loading={isSubmitting}>
            Create account
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-600">
          Already have an account?{' '}
          <Link to="/login" state={{ from }} className="font-medium text-primary-700 hover:text-primary-800">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
