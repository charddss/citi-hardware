import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { LogIn } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { useToast } from '../../context/ToastContext.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Input } from '../../components/ui/FormFields.jsx'
import { loginSchema } from '../../utils/validators.js'
import { errorMessage } from '../../services/errors.js'
import { isSupabaseConfigured } from '../../lib/config.js'

function homeFor(profile, fallback) {
  if (profile?.role === 'admin' || profile?.role === 'staff') return '/admin'
  return fallback || '/'
}

export default function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const [serverError, setServerError] = useState('')

  const from = location.state?.from || ''
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  async function onSubmit(values) {
    setServerError('')
    try {
      const data = await signIn(values.email, values.password)
      toast.success(`Welcome back, ${data.profile?.full_name || values.email}.`)
      navigate(homeFor(data.profile, from), { replace: true })
    } catch (error) {
      setServerError(errorMessage(error))
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12">
      <div className="rounded-xl border border-ink-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-primary-700">
            <LogIn className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-ink-900">Sign in</h1>
            <p className="text-sm text-ink-500">Access your quotations and reservations.</p>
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
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="Your password"
            error={errors.password?.message}
            {...register('password')}
          />

          <div className="flex items-center justify-between">
            <Link
              to="/forgot-password"
              className="text-sm font-medium text-primary-700 hover:text-primary-800"
            >
              Forgot password?
            </Link>
            <Button type="submit" loading={isSubmitting}>
              Sign in
            </Button>
          </div>
        </form>

        {!isSupabaseConfigured && (
          <div className="mt-6 rounded-lg bg-ink-50 p-3 text-xs text-ink-600">
            <p className="font-semibold text-ink-800">Demo accounts</p>
            <p className="mt-1">
              customer@demo.test - customer
              <br />
              staff@demo.test / admin@demo.test - staff &amp; admin
              <br />
              Password for all: Demo1234!
            </p>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-ink-600">
          New to CitiHardware?{' '}
          <Link to="/register" className="font-medium text-primary-700 hover:text-primary-800">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  )
}
