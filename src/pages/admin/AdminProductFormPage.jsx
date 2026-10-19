import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ImagePlus, Loader2, Save } from 'lucide-react'
import {
  useAdminProduct,
  useCreateProduct,
  useUpdateProduct,
  useUploadProductImage,
} from '../../hooks/useAdmin.js'
import { useCategories } from '../../hooks/useCatalog.js'
import { useToast } from '../../context/ToastContext.jsx'
import { productSchema } from '../../utils/validators.js'
import { Button } from '../../components/ui/Button.jsx'
import { Input, Select, Textarea } from '../../components/ui/FormFields.jsx'
import { ErrorState, PageLoading } from '../../components/ui/States.jsx'
import { errorMessage } from '../../services/errors.js'

const UNIT_HINTS = ['piece', 'box', 'pack', 'roll', 'meter', 'kg', 'litre', 'set']

function ProductForm({ mode, product }) {
  const navigate = useNavigate()
  const toast = useToast()
  const fileRef = useRef(null)
  const [uploading, setUploading] = useState(false)
  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct()
  const uploadImage = useUploadProductImage()
  const { data: categories } = useCategories()

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: product?.name || '',
      description: product?.description || '',
      brand: product?.brand || '',
      category_id: product?.category_id || '',
      image_url: product?.image_url || '',
      unit: product?.unit || 'piece',
      price: product?.price ?? '',
      low_stock_threshold: product?.low_stock_threshold ?? 5,
      is_featured: Boolean(product?.is_featured),
      initial_stock: 0,
    },
  })

  const imageUrl = useWatch({ control, name: 'image_url' })
  const featured = useWatch({ control, name: 'is_featured' })
  const nameValue = useWatch({ control, name: 'name' })
  const busy = createProduct.isPending || updateProduct.isPending || isSubmitting

  async function onSubmit(values) {
    try {
      if (mode === 'edit') {
        await updateProduct.mutateAsync({ id: product.id, data: values })
        toast.success(`"${values.name}" updated.`)
      } else {
        await createProduct.mutateAsync(values)
        toast.success(`"${values.name}" created.`)
      }
      navigate('/admin/products')
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  async function onPickImage(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploading(true)
    try {
      const url = await uploadImage.mutateAsync(file)
      setValue('image_url', url, { shouldDirty: true, shouldValidate: true })
      toast.success('Image uploaded.')
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setUploading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="space-y-4 rounded-xl border border-ink-200 bg-white p-5">
          <Input
            label="Product name"
            placeholder="e.g. Hammer 16oz"
            error={errors.name?.message}
            {...register('name')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Brand"
              placeholder="e.g. Stanley"
              error={errors.brand?.message}
              {...register('brand')}
            />
            <Input
              label="Unit of measurement"
              placeholder="piece"
              hint={`Common units: ${UNIT_HINTS.join(', ')}`}
              error={errors.unit?.message}
              {...register('unit')}
            />
          </div>

          <Textarea
            label="Description"
            rows={5}
            placeholder="Key features, sizes, materials..."
            error={errors.description?.message}
            {...register('description')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Price (PHP)"
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              error={errors.price?.message}
              {...register('price')}
            />
            <Input
              label="Low stock threshold"
              type="number"
              min="0"
              hint="Flag as low stock when available stock drops to this level"
              error={errors.low_stock_threshold?.message}
              {...register('low_stock_threshold')}
            />
          </div>

          {mode === 'create' && (
            <Input
              label="Initial stock"
              type="number"
              min="0"
              hint="Physical units on hand when this product is created"
              error={errors.initial_stock?.message}
              {...register('initial_stock')}
            />
          )}

          <Input
            label="Image URL"
            placeholder="https://... or upload a file"
            error={errors.image_url?.message}
            {...register('image_url')}
          />

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onPickImage}
            aria-label="Upload product image"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => fileRef.current?.click()}
            disabled={busy || uploading}
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ImagePlus className="h-4 w-4" />
            )}
            {uploading ? 'Uploading...' : 'Upload image'}
          </Button>
        </section>

        <aside className="space-y-4">
          <section className="rounded-xl border border-ink-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-ink-900">Preview</h2>
            <div className="mt-3 flex h-40 items-center justify-center overflow-hidden rounded-lg border border-ink-200 bg-ink-50">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Product preview"
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                />
              ) : (
                <span className="text-xs text-ink-400">No image yet</span>
              )}
            </div>
            <p className="mt-2 truncate text-xs text-ink-500">
              {nameValue || 'Product name'}
            </p>
          </section>

          <section className="space-y-4 rounded-xl border border-ink-200 bg-white p-5">
            <Select
              label="Category"
              error={errors.category_id?.message}
              {...register('category_id')}
            >
              <option value="">Uncategorized</option>
              {(categories || []).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>

            <label className="flex cursor-pointer items-start gap-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setValue('is_featured', e.target.checked, { shouldDirty: true })}
                className="mt-0.5 h-4 w-4 rounded border-ink-300 accent-primary-600"
              />
              <span>
                <span className="font-medium">Feature this product</span>
                <span className="block text-xs text-ink-500">
                  Shown in the Featured Products section on the home page.
                </span>
              </span>
            </label>

            <div className="flex gap-2 pt-2">
              <Button type="submit" className="flex-1" disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {mode === 'edit' ? 'Save changes' : 'Create product'}
              </Button>
              <Link to="/admin/products" className="flex-1">
                <Button type="button" variant="outline" className="w-full" disabled={busy}>
                  Cancel
                </Button>
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </form>
  )
}

export default function AdminProductFormPage() {
  const { id } = useParams()
  const editMode = Boolean(id)
  const { data: product, isLoading, isError, error, refetch } = useAdminProduct(id)

  if (editMode && isLoading) return <PageLoading label="Loading product..." />
  if (editMode && (isError || !product)) {
    return (
      <div className="mx-auto max-w-3xl">
        <ErrorState title="Product not found" description={error?.message} onRetry={refetch} />
        <div className="mt-4 text-center">
          <Link to="/admin/products" className="text-sm font-medium text-primary-700">
            Back to products
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div>
      <Link
        to="/admin/products"
        className="inline-flex items-center gap-1 text-sm font-medium text-ink-500 hover:text-primary-700"
      >
        <ArrowLeft className="h-4 w-4" /> Products
      </Link>
      <div className="mt-3">
        <h1 className="text-xl font-bold text-ink-900">
          {editMode ? 'Edit product' : 'Add product'}
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          {editMode
            ? 'Update catalog details. Stock is managed on the Inventory page.'
            : 'Create a catalog product and set its opening stock.'}
        </p>
      </div>

      {editMode ? (
        <ProductForm key={product.id} mode="edit" product={product} />
      ) : (
        <ProductForm key="create" mode="create" product={null} />
      )}
    </div>
  )
}
