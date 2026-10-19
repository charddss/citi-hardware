import { useQuery } from '@tanstack/react-query'
import { getCatalogApi } from '../services'

const api = () => getCatalogApi()

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => api().listCategories(),
  })
}

export function useProducts(filters = {}, options = {}) {
  return useQuery({
    queryKey: ['products', filters],
    queryFn: () => api().listProducts(filters),
    placeholderData: (prev) => prev,
    ...options,
  })
}

export function useProduct(id) {
  return useQuery({
    queryKey: ['product', id],
    queryFn: () => api().getProduct(id),
    enabled: Boolean(id),
  })
}

export function useBrands() {
  return useQuery({
    queryKey: ['brands'],
    queryFn: () => api().listBrands(),
  })
}

export function useAvailability(productIds = []) {
  const key = [...productIds].sort().join(',')
  return useQuery({
    queryKey: ['availability', key],
    queryFn: () => api().getAvailability([...productIds]),
    enabled: productIds.length > 0,
  })
}

export function useSettings() {
  return useQuery({
    queryKey: ['settings'],
    queryFn: () => api().getSettings(),
    staleTime: 5 * 60_000,
  })
}
