import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { UserPlus, MailCheck, ShieldCheck, ShoppingBag, UserCog } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { useToast } from '../../context/ToastContext.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Input } from '../../components/ui/FormFields.jsx'
import { registerSchema } from '../../utils/validators.js'
import { errorMessage } from '../../services/errors.js'

const ROLE_OPTIONS = [
  {
    value: 'customer',
    label: 'Customer',
    icon: ShoppingBag,
    description: 'Reserve available products online for pickup',
  },
  {
    value: 'staff',
    label: 'Staff',
    icon: UserCog,
    description: 'Manage store operations (needs access code)',
  },
  {
    value: 'admin',
    label: 'Admin',
    icon: ShieldCheck,
    description: 'Full access including settings (needs access code)',
  },
]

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
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      role: 'customer',
      accessCode: '',
    },
  })

  const selectedRole = useWatch({ control, name: 'role' })
  const needsCode = selectedRole === 'staff' || selectedRole === 'admin'

  async function onSubmit(values) {
    setServerError('')
    try {
      const data = await signUp({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        phone: values.phone,
        role: values.role,
        accessCode: values.accessCode,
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
            <p className="text-sm text-ink-500">Reserve products online for in-store pickup.</p>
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

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-ink-700">Account type</legend>
            <div className="grid grid-cols-3 gap-2">
              {ROLE_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-center transition-colors ${
                    selectedRole === option.value
                      ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-500/30'
                      : 'border-ink-300 bg-white hover:border-primary-300 hover:bg-ink-50'
                  }`}
                >
                  <input
                    type="radio"
                    value={option.value}
                    className="sr-only"
                    {...register('role')}
                  />
                  <option.icon
                    className={`h-4 w-4 ${selectedRole === option.value ? 'text-primary-700' : 'text-ink-400'}`}
                  />
                  <span className="text-xs font-semibold text-ink-900">{option.label}</span>
                  <span className="hidden text-[10px] leading-tight text-ink-500 sm:block">
                    {option.description}
                  </span>
                </label>
              ))}
            </div>
            {errors.role && <p className="text-xs font-medium text-primary-600">{errors.role.message}</p>}
          </fieldset>

          {needsCode && (
            <Input
              label="Access code"
              type="password"
              autoComplete="off"
              placeholder="Provided by the store administrator"
              hint="Required to register as staff or admin. Customers do not need a code."
              error={errors.accessCode?.message}
              {...register('accessCode')}
            />
          )}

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
