import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Full name is required').max(80, 'Name is too long'),
    email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
    phone: z
      .string()
      .min(7, 'Enter a valid phone number')
      .max(20, 'Phone number is too long')
      .regex(/^[0-9+\-\s()]+$/, 'Phone number contains invalid characters'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
    role: z.enum(['customer', 'staff', 'admin']).optional().default('customer'),
    accessCode: z.string().optional().default(''),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .refine((data) => data.role === 'customer' || data.accessCode.trim().length > 0, {
    message: 'Access code is required for staff or admin registration',
    path: ['accessCode'],
  })

export const profileSchema = z.object({
  fullName: z.string().min(2, 'Full name is required').max(80, 'Name is too long'),
  phone: z
    .string()
    .min(7, 'Enter a valid phone number')
    .max(20, 'Phone number is too long')
    .regex(/^[0-9+\-\s()]*$/, 'Phone number contains invalid characters'),
})

export const productSchema = z.object({
  name: z.string().min(2, 'Product name is required').max(120, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional().default(''),
  brand: z.string().max(60, 'Brand is too long').optional().default(''),
  category_id: z.string().optional(),
  image_url: z.string().max(500, 'Image URL is too long').optional().default(''),
  unit: z.string().min(1, 'Unit of measurement is required').max(20, 'Unit is too long'),
  price: z.coerce
    .number({ message: 'Price must be a number' })
    .min(0, 'Price must be zero or greater'),
  low_stock_threshold: z.coerce
    .number({ message: 'Threshold must be a number' })
    .int('Threshold must be a whole number')
    .min(0, 'Threshold cannot be negative'),
  is_featured: z.boolean().optional().default(false),
  initial_stock: z.coerce
    .number({ message: 'Initial stock must be a number' })
    .int('Initial stock must be a whole number')
    .min(0, 'Initial stock cannot be negative')
    .optional()
    .default(0),
})

export const quotationRequestSchema = z.object({
  notes: z.string().max(1000, 'Notes are too long').optional().default(''),
})

export const reservationRequestSchema = z.object({
  notes: z.string().max(1000, 'Notes are too long').optional().default(''),
})

export function firstError(error) {
  if (!error?.issues?.length) return null
  return error.issues[0].message
}

export function zodFieldErrors(zodError) {
  const result = {}
  zodError?.issues?.forEach((issue) => {
    const key = issue.path.join('.')
    if (!result[key]) result[key] = issue.message
  })
  return result
}
