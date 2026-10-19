import { describe, expect, it } from 'vitest'
import { firstError, loginSchema, productSchema, registerSchema, zodFieldErrors } from './validators.js'

describe('loginSchema', () => {
  it('accepts valid credentials', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: 'x' }).success).toBe(true)
  })

  it('rejects a malformed email', () => {
    const result = loginSchema.safeParse({ email: 'nope', password: 'x' })
    expect(result.success).toBe(false)
    expect(firstError(result.error)).toMatch(/valid email/i)
  })

  it('rejects an empty password', () => {
    const result = loginSchema.safeParse({ email: 'a@b.com', password: '' })
    expect(result.success).toBe(false)
  })
})

describe('registerSchema', () => {
  const valid = {
    fullName: 'Juan Dela Cruz',
    email: 'juan@example.com',
    phone: '09171234567',
    password: 'Secret123',
    confirmPassword: 'Secret123',
  }

  it('accepts a complete registration', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true)
  })

  it('rejects mismatched passwords', () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: 'Different1' })
    expect(result.success).toBe(false)
    expect(firstError(result.error)).toMatch(/do not match/i)
  })

  it('rejects invalid phone characters', () => {
    const result = registerSchema.safeParse({ ...valid, phone: '09x7!x3' })
    expect(result.success).toBe(false)
    expect(firstError(result.error)).toMatch(/invalid characters/i)
  })

  it('rejects passwords shorter than 8 characters', () => {
    const result = registerSchema.safeParse({ ...valid, password: 'abc', confirmPassword: 'abc' })
    expect(result.success).toBe(false)
  })

  it('defaults to the customer role without an access code', () => {
    const result = registerSchema.safeParse(valid)
    expect(result.success).toBe(true)
    expect(result.data.role).toBe('customer')
    expect(result.data.accessCode).toBe('')
  })

  it('requires an access code for staff and admin roles', () => {
    const staff = registerSchema.safeParse({ ...valid, role: 'staff' })
    expect(staff.success).toBe(false)
    expect(firstError(staff.error)).toMatch(/access code/i)

    const admin = registerSchema.safeParse({ ...valid, role: 'admin' })
    expect(admin.success).toBe(false)
  })

  it('accepts staff and admin roles with an access code', () => {
    expect(
      registerSchema.safeParse({ ...valid, role: 'staff', accessCode: 'CITIHARD2026' }).success,
    ).toBe(true)
    expect(
      registerSchema.safeParse({ ...valid, role: 'admin', accessCode: 'CITIHARD2026' }).success,
    ).toBe(true)
  })

  it('rejects unknown roles', () => {
    const result = registerSchema.safeParse({ ...valid, role: 'superuser' })
    expect(result.success).toBe(false)
  })
})

describe('productSchema', () => {
  it('coerces numeric strings and applies defaults', () => {
    const result = productSchema.safeParse({
      name: 'Hammer',
      unit: 'piece',
      price: '199.50',
      low_stock_threshold: '3',
    })
    expect(result.success).toBe(true)
    expect(result.data.price).toBe(199.5)
    expect(result.data.low_stock_threshold).toBe(3)
    expect(result.data.initial_stock).toBe(0)
    expect(result.data.is_featured).toBe(false)
  })

  it('requires a name and a unit', () => {
    const result = productSchema.safeParse({ price: '10' })
    expect(result.success).toBe(false)
    const errors = zodFieldErrors(result.error)
    expect(errors.name).toBeTruthy()
    expect(errors.unit).toBeTruthy()
  })

  it('rejects negative price and fractional threshold', () => {
    const base = { name: 'Cement', unit: 'bag', price: '1', low_stock_threshold: '2' }
    expect(productSchema.safeParse({ ...base, price: '-1' }).success).toBe(false)
    expect(productSchema.safeParse({ ...base, low_stock_threshold: '2.5' }).success).toBe(false)
  })
})

describe('zodFieldErrors / firstError', () => {
  it('maps issues to field keys', () => {
    const result = loginSchema.safeParse({ email: 'bad', password: '' })
    const errors = zodFieldErrors(result.error)
    expect(errors.email).toBeTruthy()
    expect(errors.password).toBeTruthy()
  })

  it('returns null when there is no error', () => {
    expect(firstError(null)).toBeNull()
    expect(firstError({ issues: [] })).toBeNull()
  })
})
